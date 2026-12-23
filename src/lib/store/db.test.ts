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
	labFromCards,
	recentPulls,
	resetGame,
	savePull,
	saveSettings,
	saveSynthesis,
	type GameDb,
	type Migration
} from './db.ts';
import { TEST_CATALOG } from '../engine/test-catalog.ts';
import { DOPAMINE_ATOMS, emptyLab, type LabState } from '../engine/synthesis.ts';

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
			lab: emptyLab,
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
		await db.put('profile', { createdAt: 1, engine: damaged, lab: emptyLab }, 'me');

		const loaded = await loadGame(db);
		expect(loaded.status).toBe('corrupt');
		expect(loaded.status === 'corrupt' && loaded.reason).toMatch(/molecules/);
		expect((await db.get('profile', 'me'))?.engine).toEqual(damaged);
	});

	it('is reported when fields are missing', async () => {
		const { db } = await freshDb();
		await db.put(
			'profile',
			{ createdAt: 1, engine: { pullCount: 3 } as unknown as EngineState, lab: emptyLab },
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
		expect(upgraded.version).toBe(MIGRATIONS.length + 1);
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

describe('schema version 2: synthesis', () => {
	it('gives an older save the atoms its pulls would have given', async () => {
		const name = `test-${++counter}`;
		const v1 = await openGameDb({ name, migrations: MIGRATIONS.slice(0, 1) });
		const engine = { ...initialEngineState, pullCount: 6 };
		// A version-1 profile has no lab.
		await v1.put('profile', { createdAt: 1, engine } as never, 'me');
		const card = (creatureId: string, count: number) => ({
			key: `${creatureId}:standard`,
			creatureId,
			edition: 'standard' as const,
			count,
			firstPullNumber: 1,
			firstAt: 1
		});
		// Graphyte (Carbon Common), Bolt Mite (Nitrogen Uncommon), Dopa Prime (Mythic).
		await v1.put('cards', card('C-01', 3));
		await v1.put('cards', card('N-01', 2));
		await v1.put('cards', card('M-01', 1));
		v1.close();

		const v2 = await openGameDb({ name });
		opened.push(v2);
		const loaded = await loadGame(v2);
		expect(loaded.status).toBe('loaded');
		const lab = (loaded as { lab: LabState }).lab;
		expect(lab.atoms).toEqual({
			C: 3 + DOPAMINE_ATOMS.C,
			H: DOPAMINE_ATOMS.H,
			N: 2 + DOPAMINE_ATOMS.N,
			O: DOPAMINE_ATOMS.O
		});
		expect(lab).toEqual(labFromCards(await loadCollection(v2)));
		// Recipes it could already make are revealed.
		expect(lab.known).toContain('h2');
	});

	it('leaves a database with no game alone', async () => {
		const name = `test-${++counter}`;
		(await openGameDb({ name, migrations: MIGRATIONS.slice(0, 1) })).close();
		const v2 = await openGameDb({ name });
		opened.push(v2);
		expect((await loadGame(v2)).status).toBe('new');
	});
});

describe('the lab', () => {
	it('adds each pull’s atoms in the same save', async () => {
		const { db } = await freshDb();
		const rng = seededRng(3);
		let state = initialEngineState;
		const total = { C: 0, H: 0, N: 0, O: 0 };
		for (let i = 0; i < 40; i++) {
			const next = pull(state, rng);
			await savePull(db, next.result, next.state);
			for (const atom of ['C', 'H', 'N', 'O'] as const) total[atom] += next.result.atoms[atom];
			state = next.state;
		}
		const loaded = await loadGame(db);
		expect(loaded.status === 'loaded' && loaded.lab.atoms).toEqual(total);
	});

	it('adds no atoms for a refused (two-tab) pull', async () => {
		const { db } = await freshDb();
		const a = pull(initialEngineState, seededRng(1));
		const b = pull(initialEngineState, seededRng(2));
		await savePull(db, a.result, a.state);
		await savePull(db, b.result, b.state);
		const loaded = await loadGame(db);
		expect(loaded.status === 'loaded' && loaded.lab.atoms).toEqual(a.result.atoms);
	});

	it('makes a compound from the saved atoms, and refuses what it can’t make', async () => {
		const { db } = await freshDb();
		const lab: LabState = { ...emptyLab, atoms: { C: 0, H: 2, N: 0, O: 0 }, known: ['h2'] };
		await db.put('profile', { createdAt: 1, engine: initialEngineState, lab }, 'me');

		const made = await saveSynthesis(db, 'h2');
		expect(made.status).toBe('made');
		const loaded = await loadGame(db);
		expect(loaded.status === 'loaded' && loaded.lab).toMatchObject({
			atoms: { C: 0, H: 0, N: 0, O: 0 },
			stock: { h2: 1 },
			made: { h2: 1 }
		});
		// The atoms are spent: a second tab trying the same thing is refused.
		expect((await saveSynthesis(db, 'h2')).status).toBe('cannot');
		expect((await saveSynthesis(db, 'h2o')).status).toBe('cannot');
	});

	it('gives the unlocked creature’s card the first time only, in the same save', async () => {
		const { db } = await freshDb();
		const lab: LabState = { ...emptyLab, atoms: { C: 0, H: 4, N: 0, O: 2 }, known: ['h2o'] };
		const engine = { ...initialEngineState, pullCount: 12 };
		await db.put('profile', { createdAt: 1, engine, lab }, 'me');

		const first = await saveSynthesis(db, 'h2o', 5_000);
		expect(first.status === 'made' && first.unlocked).toEqual(['H-03']);
		expect(await loadCollection(db)).toEqual([
			{
				key: 'H-03:standard',
				creatureId: 'H-03',
				edition: 'standard',
				count: 1,
				firstPullNumber: 12,
				firstAt: 5_000
			}
		]);

		const second = await saveSynthesis(db, 'h2o');
		expect(second.status === 'made' && second.unlocked).toEqual([]);
		expect((await loadCollection(db))[0]?.count).toBe(1);
	});

	it('has nothing to make before the first pull', async () => {
		const { db } = await freshDb();
		expect(await saveSynthesis(db, 'h2')).toEqual({ status: 'no-game' });
	});

	it('reports a damaged lab, and leaves it as it is', async () => {
		const { db } = await freshDb();
		const lab = { ...emptyLab, atoms: { C: -1, H: 0, N: 0, O: 0 } };
		await db.put('profile', { createdAt: 1, engine: initialEngineState, lab }, 'me');
		const loaded = await loadGame(db);
		expect(loaded.status === 'corrupt' && loaded.reason).toMatch(/atoms\.C/);
		expect((await db.get('profile', 'me'))?.lab).toEqual(lab);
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

describe('a lab saved before a recipe was revealed', () => {
	it('can still make what it can afford', async () => {
		const name = `test-${++counter}`;
		const db = await openGameDb({ name });
		opened.push(db);
		const lab: LabState = { ...emptyLab, atoms: { C: 0, H: 2, N: 0, O: 0 } };
		await db.put('profile', { createdAt: 1, engine: initialEngineState, lab }, 'me');
		expect((await saveSynthesis(db, 'h2')).status).toBe('made');
	});
});
