import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { initialEngineState, pull as enginePull, type EngineState } from '../engine/engine.ts';
import { seededRng } from '../engine/rng.ts';
import {
	HISTORY_LIMIT,
	MIGRATIONS,
	addToCard,
	defaultSettings,
	loadCollection,
	loadGame,
	openGameDb,
	recentPulls,
	resetGame,
	savePull,
	saveSettings,
	type GameDb,
	type Migration
} from './db.ts';
import { TEST_CATALOG } from '../engine/test-catalog.ts';

const pull = (state: EngineState, rng: Parameters<typeof enginePull>[1]) =>
	enginePull(state, rng, TEST_CATALOG);

let counter = 0;
const opened: GameDb[] = [];
/** A fresh database per test, so tests can't see each other's saves. */
async function freshDb(name = `test-${++counter}`) {
	const db = await openGameDb({ name });
	opened.push(db);
	return { db, name };
}
afterEach(() => {
	for (const db of opened.splice(0)) db.close();
});

/** Make `n` pulls from `state`, saving each one. */
async function pullAndSave(
	db: GameDb,
	n: number,
	state: EngineState = initialEngineState,
	seed = 7
) {
	const rng = seededRng(seed);
	for (let i = 0; i < n; i++) {
		const next = pull(state, rng);
		expect(await savePull(db, next.result, next.state, 1_000 + i)).toBe('saved');
		state = next.state;
	}
	return state;
}

describe('a new game', () => {
	it('starts empty, with default settings', async () => {
		const { db } = await freshDb();
		expect(await loadGame(db)).toEqual({
			status: 'new',
			engine: initialEngineState,
			settings: defaultSettings
		});
	});

	it('has every store the tech spec lists', async () => {
		const { db } = await freshDb();
		expect([...db.objectStoreNames].sort()).toEqual([
			'badges',
			'cards',
			'history',
			'profile',
			'settings'
		]);
		expect(db.version).toBe(MIGRATIONS.length);
	});
});

describe('saving pulls', () => {
	it('survives closing and reopening the database (a reload)', async () => {
		const { db, name } = await freshDb();
		const state = await pullAndSave(db, 25);
		db.close();

		const reopened = await openGameDb({ name });
		opened.push(reopened);
		const loaded = await loadGame(reopened);
		expect(loaded).toMatchObject({ status: 'loaded', engine: state });
		expect((await recentPulls(reopened)).length).toBe(25);
	});

	it('keeps each pull with its rolls, newest first', async () => {
		const { db } = await freshDb();
		await pullAndSave(db, 3);
		const pulls = await recentPulls(db);
		expect(pulls.map((p) => p.pullNumber)).toEqual([3, 2, 1]);
		expect(pulls[0]?.result.rolls.length).toBeGreaterThanOrEqual(3);
		expect(pulls[2]?.at).toBe(1_000);
	});

	it('keeps the profile creation time from the first save', async () => {
		const { db } = await freshDb();
		await pullAndSave(db, 3);
		expect((await db.get('profile', 'me'))?.createdAt).toBe(1_000);
	});

	it(`keeps only the newest ${HISTORY_LIMIT} pulls`, async () => {
		const { db } = await freshDb();
		await pullAndSave(db, HISTORY_LIMIT + 5);
		// Count what's stored, not what recentPulls returns (it stops at the limit anyway).
		expect(await db.count('history')).toBe(HISTORY_LIMIT);
		const pulls = await recentPulls(db, HISTORY_LIMIT + 50);
		expect(pulls[0]?.pullNumber).toBe(HISTORY_LIMIT + 5);
		expect(pulls.at(-1)?.pullNumber).toBe(6);
	});
});

describe('two tabs', () => {
	it('refuses a pull that was rolled on an out-of-date game, and writes nothing', async () => {
		const { db } = await freshDb();
		// Tab A and tab B both load the new game.
		const a = pull(initialEngineState, seededRng(1));
		const b = pull(initialEngineState, seededRng(2));
		expect(await savePull(db, a.result, a.state)).toBe('saved');
		expect(await savePull(db, b.result, b.state)).toBe('conflict');

		const loaded = await loadGame(db);
		expect(loaded).toMatchObject({ status: 'loaded', engine: a.state });
		expect((await recentPulls(db)).map((p) => p.result)).toEqual([a.result]);
	});
});

describe('a damaged save', () => {
	it('is reported with the reason, and left as it is', async () => {
		const { db } = await freshDb();
		const damaged = { ...initialEngineState, molecules: -5 };
		await db.put('profile', { createdAt: 1, engine: damaged }, 'me');

		const loaded = await loadGame(db);
		expect(loaded.status).toBe('corrupt');
		expect(loaded.status === 'corrupt' && loaded.reason).toMatch(/molecules/);
		expect((await db.get('profile', 'me'))?.engine).toEqual(damaged);
	});

	it('is reported when fields are missing', async () => {
		const { db } = await freshDb();
		await db.put(
			'profile',
			{ createdAt: 1, engine: { pullCount: 3 } as unknown as EngineState },
			'me'
		);
		const loaded = await loadGame(db);
		expect(loaded.status === 'corrupt' && loaded.reason).toMatch(/missing/);
	});
});

describe('settings and reset', () => {
	it('saves settings', async () => {
		const { db } = await freshDb();
		await saveSettings(db, { skipAnticipation: true, anticipationSeconds: 0.8 });
		expect((await loadGame(db)).settings).toEqual({
			skipAnticipation: true,
			anticipationSeconds: 0.8
		});
	});

	it('wipes the game but keeps settings', async () => {
		const { db } = await freshDb();
		await pullAndSave(db, 5);
		await saveSettings(db, { skipAnticipation: true, anticipationSeconds: null });
		await resetGame(db);

		const loaded = await loadGame(db);
		expect(loaded).toMatchObject({ status: 'new', engine: initialEngineState });
		expect(loaded.settings.skipAnticipation).toBe(true);
		expect(await recentPulls(db)).toEqual([]);
	});
});

describe('schema migrations', () => {
	it('upgrade an existing database step by step, keeping its data', async () => {
		const { db, name } = await freshDb();
		const state = await pullAndSave(db, 4);
		db.close();

		let runs = 0;
		// A pretend version 2: adds an index to history.
		const v2: Migration = (_db, tx) => {
			runs++;
			// Not in the real schema's types, on purpose: this version only exists here.
			tx.objectStore('history').createIndex('by-time' as never, 'at');
		};
		const upgraded = await openGameDb({ name, migrations: [...MIGRATIONS, v2] });
		opened.push(upgraded);
		expect(upgraded.version).toBe(2);
		expect(runs).toBe(1);
		expect(await loadGame(upgraded)).toMatchObject({ status: 'loaded', engine: state });
		expect(upgraded.transaction('history').store.indexNames.contains('by-time' as never)).toBe(
			true
		);
		upgraded.close();

		// Opening again at the same version runs nothing.
		const again = await openGameDb({ name, migrations: [...MIGRATIONS, v2] });
		opened.push(again);
		expect(runs).toBe(1);
	});
});

describe('the collection', () => {
	it('saves each pull’s card, counting repeats', async () => {
		const { db } = await freshDb();
		const state = await pullAndSave(db, 300);
		const cards = await loadCollection(db);
		const total = cards.reduce((sum, c) => sum + c.count, 0);
		expect(total).toBe(state.pullCount);
		for (const card of cards) {
			expect(card.key).toBe(`${card.creatureId}:${card.edition}`);
			expect(card.firstPullNumber).toBeGreaterThanOrEqual(1);
		}
		// Every pull in the history is in the collection.
		for (const { result } of await recentPulls(db)) {
			expect(
				cards.some((c) => c.creatureId === result.creatureId && c.edition === result.edition)
			).toBe(true);
		}
	});

	it('remembers when each card was first pulled', async () => {
		const { db } = await freshDb();
		await pullAndSave(db, 1);
		const [card] = await loadCollection(db);
		expect(card).toMatchObject({ count: 1, firstPullNumber: 1, firstAt: 1_000 });
	});

	it('adds nothing for a refused (two-tab) pull', async () => {
		const { db } = await freshDb();
		const a = pull(initialEngineState, seededRng(1));
		const b = pull(initialEngineState, seededRng(2));
		await savePull(db, a.result, a.state);
		await savePull(db, b.result, b.state);
		expect((await loadCollection(db)).reduce((n, c) => n + c.count, 0)).toBe(1);
	});

	it('is wiped by reset', async () => {
		const { db } = await freshDb();
		await pullAndSave(db, 10);
		await resetGame(db);
		expect(await loadCollection(db)).toEqual([]);
	});
});

describe('addToCard', () => {
	it('starts a new card at 1 and adds to an existing one', () => {
		const first = addToCard(undefined, { creatureId: 'C-01', edition: 'holo', pullNumber: 7 }, 5);
		expect(first).toEqual({
			key: 'C-01:holo',
			creatureId: 'C-01',
			edition: 'holo',
			count: 1,
			firstPullNumber: 7,
			firstAt: 5
		});
		const second = addToCard(first, { creatureId: 'C-01', edition: 'holo', pullNumber: 9 }, 6);
		expect(second).toEqual({ ...first, count: 2 });
	});
});
