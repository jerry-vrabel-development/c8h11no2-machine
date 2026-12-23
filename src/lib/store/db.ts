// Saving the game in IndexedDB (tech-spec: "Persistence layer (idb)").
//
// One database, five object stores. Every schema change gets a new version and
// a migration step; a pull is saved in a single transaction, so a closed tab
// can't leave half a pull behind; and a save only goes through if it builds on
// the latest saved pull, so two open tabs can't silently overwrite each other.

import {
	openDB,
	type DBSchema,
	type IDBPDatabase,
	type IDBPTransaction,
	type StoreNames
} from 'idb';
import {
	assertEngineState,
	initialEngineState,
	type EngineState,
	type PullResult
} from '../engine/engine.ts';
import type { Edition } from '../engine/engine.ts';
import {
	assertLab,
	atomsForPull,
	emptyLab,
	receiveAtoms,
	revealRecipes,
	synthesize,
	type LabState
} from '../engine/synthesis.ts';
import { CREATURES, creatureUnlockedBy } from '../creatures/creatures.ts';

export const DB_NAME = 'c8h11no2-machine';
/** Pull history kept, newest first; older pulls are dropped (tech spec: rolling 1,000). */
export const HISTORY_LIMIT = 1_000;

export interface Profile {
	/** When this browser's game was started. */
	readonly createdAt: number;
	readonly engine: EngineState;
	/** Atoms and compounds for synthesis (added in schema version 2). */
	readonly lab: LabState;
}

export interface PullRecord {
	readonly pullNumber: number;
	/** When the pull was made (ms since epoch). */
	readonly at: number;
	/** Everything the engine decided, rolls included, for transparency mode. */
	readonly result: PullResult;
}

/** One creature × edition in the collection, with how many times it's been pulled. */
export interface CardRecord {
	/** `${creatureId}:${edition}` */
	readonly key: string;
	readonly creatureId: string;
	readonly edition: Edition;
	readonly count: number;
	readonly firstPullNumber: number;
	readonly firstAt: number;
}

/** A badge earned. The store is ready; badges come later. */
export interface BadgeRecord {
	readonly id: string;
	readonly earnedAt: number;
}

export interface Settings {
	readonly skipAnticipation: boolean;
	/** Fixed anticipation length in seconds, or null for random. */
	readonly anticipationSeconds: number | null;
}

export const defaultSettings: Settings = { skipAnticipation: false, anticipationSeconds: null };

interface GameSchema extends DBSchema {
	profile: { key: 'me'; value: Profile };
	history: { key: number; value: PullRecord };
	cards: { key: string; value: CardRecord };
	badges: { key: string; value: BadgeRecord };
	settings: { key: 'settings'; value: Settings };
}

export type GameDb = IDBPDatabase<GameSchema>;
type UpgradeTx = IDBPTransaction<GameSchema, StoreNames<GameSchema>[], 'versionchange'>;

/**
 * Migrations, in order. MIGRATIONS[n] takes the database from version n to
 * n + 1. Never edit a shipped step; add a new one.
 */
export type Migration = (db: GameDb, tx: UpgradeTx) => void;

export const MIGRATIONS: readonly Migration[] = [
	// 0 → 1: the first schema (2026-12-10, #18).
	(db) => {
		db.createObjectStore('profile');
		db.createObjectStore('history', { keyPath: 'pullNumber' });
		db.createObjectStore('cards', { keyPath: 'key' });
		db.createObjectStore('badges', { keyPath: 'id' });
		db.createObjectStore('settings');
	},
	// 1 → 2: synthesis (2026-12-23). Saves from before it get the atoms their
	// pulls would have given, counted from the collection (every pull is in it).
	(_db, tx) => {
		const profiles = tx.objectStore('profile');
		void Promise.all([profiles.get('me'), tx.objectStore('cards').getAll()]).then(
			([profile, cards]) => {
				if (profile) return profiles.put({ ...profile, lab: labFromCards(cards) }, 'me');
			}
		);
	}
];

/** The lab a save would have if every pull in `cards` had given its atoms. */
export function labFromCards(cards: readonly CardRecord[]): LabState {
	let lab = emptyLab;
	for (const card of cards) {
		const creature = CREATURES.find((c) => c.id === card.creatureId);
		if (!creature) continue;
		const one = atomsForPull(creature.family, creature.tier);
		lab = receiveAtoms(lab, {
			C: one.C * card.count,
			H: one.H * card.count,
			N: one.N * card.count,
			O: one.O * card.count
		});
	}
	return lab;
}

export interface OpenOptions {
	name?: string;
	/** For tests: a different list of migrations. */
	migrations?: readonly Migration[];
}

/** Opens (and if needed creates or upgrades) the game database. */
export async function openGameDb(options: OpenOptions = {}): Promise<GameDb> {
	const migrations = options.migrations ?? MIGRATIONS;
	return openDB<GameSchema>(options.name ?? DB_NAME, migrations.length, {
		upgrade(db, oldVersion, _newVersion, tx) {
			for (let v = oldVersion; v < migrations.length; v++) migrations[v]!(db, tx);
		}
	});
}

export type LoadResult =
	| {
			readonly status: 'new' | 'loaded';
			readonly engine: EngineState;
			readonly lab: LabState;
			readonly settings: Settings;
	  }
	| { readonly status: 'corrupt'; readonly reason: string; readonly settings: Settings };

/** Reads the saved game. A save that fails validation is reported, never repaired or overwritten. */
export async function loadGame(db: GameDb): Promise<LoadResult> {
	const settings = { ...defaultSettings, ...(await db.get('settings', 'settings')) };
	const profile = await db.get('profile', 'me');
	if (!profile) return { status: 'new', engine: initialEngineState, lab: emptyLab, settings };
	try {
		assertEngineState(profile.engine);
		assertLab(profile.lab);
	} catch (error) {
		return { status: 'corrupt', reason: (error as Error).message, settings };
	}
	// Recipes added in a later version are revealed for saves that can already make them.
	return { status: 'loaded', engine: profile.engine, lab: revealRecipes(profile.lab), settings };
}

export type SaveResult = 'saved' | 'conflict';

/**
 * Saves one pull, its card and the engine state after it, atomically. Returns 'conflict'
 * (and writes nothing) if the saved game has moved on since `result` was
 * rolled, e.g. a pull in another tab.
 */
export async function savePull(
	db: GameDb,
	result: PullResult,
	engine: EngineState,
	now: number = Date.now()
): Promise<SaveResult> {
	const tx = db.transaction(['profile', 'history', 'cards'], 'readwrite');
	const profile = await tx.objectStore('profile').get('me');
	const savedPulls = profile?.engine.pullCount ?? 0;
	if (savedPulls !== result.pullNumber - 1) {
		await tx.done;
		return 'conflict';
	}
	const key = cardKey(result.creatureId, result.edition);
	const card = await tx.objectStore('cards').get(key);
	await Promise.all([
		tx.objectStore('profile').put(
			{
				createdAt: profile?.createdAt ?? now,
				engine,
				lab: receiveAtoms(profile?.lab ?? emptyLab, result.atoms)
			},
			'me'
		),
		tx.objectStore('cards').put(addToCard(card, result, now)),
		tx.objectStore('history').put({ pullNumber: result.pullNumber, at: now, result }),
		// Keep the newest HISTORY_LIMIT pulls.
		result.pullNumber > HISTORY_LIMIT
			? tx.objectStore('history').delete(IDBKeyRange.upperBound(result.pullNumber - HISTORY_LIMIT))
			: Promise.resolve(),
		tx.done
	]);
	return 'saved';
}

export type SynthesisResult =
	| {
			readonly status: 'made';
			readonly lab: LabState;
			/** Creatures this made unlock for the first time; each one's card was added. */
			readonly unlocked: readonly string[];
	  }
	| { readonly status: 'cannot'; readonly lab: LabState }
	| { readonly status: 'no-game' };

/**
 * Makes one compound from the saved lab, in one transaction. Works from what's
 * saved, not from what a page last showed, so two tabs can't spend the same
 * atoms twice. 'cannot' (nothing written) when the saved lab can't make it.
 */
export async function saveSynthesis(
	db: GameDb,
	recipeId: string,
	now: number = Date.now()
): Promise<SynthesisResult> {
	const tx = db.transaction(['profile', 'cards'], 'readwrite');
	const profile = await tx.objectStore('profile').get('me');
	if (!profile) {
		await tx.done;
		return { status: 'no-game' };
	}
	const saved = revealRecipes(profile.lab);
	let lab: LabState;
	try {
		lab = synthesize(saved, recipeId);
	} catch {
		await tx.done;
		return { status: 'cannot', lab: saved };
	}
	// A compound made for the first time unlocks its creature, and gives its first card.
	const unlocked = Object.keys(lab.made)
		.filter((id) => !(id in saved.made))
		.map((id) => creatureUnlockedBy(id)?.id)
		.filter((id) => id !== undefined);
	const cards = tx.objectStore('cards');
	const pullNumber = profile.engine.pullCount;
	const gifts = await Promise.all(
		unlocked.map(async (creatureId) =>
			addToCard(
				await cards.get(cardKey(creatureId, 'standard')),
				{ creatureId, edition: 'standard', pullNumber },
				now
			)
		)
	);
	await Promise.all([
		tx.objectStore('profile').put({ ...profile, lab }, 'me'),
		...gifts.map((card) => cards.put(card)),
		tx.done
	]);
	return { status: 'made', lab, unlocked };
}

export function cardKey(creatureId: string, edition: Edition): string {
	return `${creatureId}:${edition}`;
}

/** The card record after one more of it was pulled. Pure; also used for unsaved play. */
export function addToCard(
	card: CardRecord | undefined,
	result: Pick<PullResult, 'creatureId' | 'edition' | 'pullNumber'>,
	now: number
): CardRecord {
	return card
		? { ...card, count: card.count + 1 }
		: {
				key: cardKey(result.creatureId, result.edition),
				creatureId: result.creatureId,
				edition: result.edition,
				count: 1,
				firstPullNumber: result.pullNumber,
				firstAt: now
			};
}

/** Every card collected. */
export async function loadCollection(db: GameDb): Promise<CardRecord[]> {
	return db.getAll('cards');
}

export async function saveSettings(db: GameDb, settings: Settings): Promise<void> {
	await db.put('settings', settings, 'settings');
}

/** The newest `limit` pulls, newest first. */
export async function recentPulls(db: GameDb, limit = HISTORY_LIMIT): Promise<PullRecord[]> {
	const out: PullRecord[] = [];
	let cursor = await db.transaction('history').store.openCursor(null, 'prev');
	while (cursor && out.length < limit) {
		out.push(cursor.value);
		cursor = await cursor.continue();
	}
	return out;
}

/** Wipes the saved game (ethics.md: reset is always available). Settings are kept. */
export async function resetGame(db: GameDb): Promise<void> {
	const tx = db.transaction(['profile', 'history', 'cards', 'badges'], 'readwrite');
	await Promise.all([
		tx.objectStore('profile').clear(),
		tx.objectStore('history').clear(),
		tx.objectStore('cards').clear(),
		tx.objectStore('badges').clear(),
		tx.done
	]);
}
