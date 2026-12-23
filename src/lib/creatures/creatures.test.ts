import { describe, expect, it } from 'vitest';
import {
	TIER_WEIGHTS,
	assertCatalog,
	creatureOdds,
	initialEngineState,
	pull,
	type EngineState
} from '../engine/engine.ts';
import { seededRng } from '../engine/rng.ts';
import { CREATURES, catalogFor, creatureById, creatureUnlockedBy } from './creatures.ts';
import { RECIPES, recipeById } from '../engine/synthesis.ts';

const HEX = /^#[0-9a-f]{6}$/;
const PREFIX: Record<string, string> = { carbon: 'C', hydrogen: 'H', nitrogen: 'N', oxygen: 'O' };

describe('creature data', () => {
	it('has unique ids', () => {
		const ids = CREATURES.map((c) => c.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('follows the card-bible id format', () => {
		for (const c of CREATURES) {
			if (c.tier === 'mythic') expect(c.id).toMatch(/^M-\d{2}$/);
			else if (c.tier === 'legendary') expect(c.id).toMatch(/^L-\d{2}$/);
			else expect(c.id, c.name).toMatch(new RegExp(`^${PREFIX[c.family]}-\\d{2}$`));
		}
	});

	it('keeps Dopamine and Mythic together, as the engine does', () => {
		for (const c of CREATURES) expect(c.family === 'dopamine', c.id).toBe(c.tier === 'mythic');
	});

	it('only uses tiers the engine can roll', () => {
		const tiers = new Set<string>(TIER_WEIGHTS.map((t) => t.name));
		for (const c of CREATURES) expect(tiers.has(c.tier), c.id).toBe(true);
	});

	it('covers #17: 10+ creatures across C, H, N, O and at least one Mythic', () => {
		expect(CREATURES.length).toBeGreaterThanOrEqual(10);
		const families = new Set(CREATURES.map((c) => c.family));
		for (const f of ['carbon', 'hydrogen', 'nitrogen', 'oxygen', 'dopamine']) {
			expect(families.has(f as never), f).toBe(true);
		}
	});

	it('gives every finished entry a name and flavor text', () => {
		for (const c of CREATURES) {
			expect(c.name.trim(), c.id).not.toBe('');
			if (!c.placeholder) expect(c.flavor, c.id).toBeTruthy();
		}
	});

	it('uses valid colours in both palettes', () => {
		for (const c of CREATURES) {
			for (const palette of [c.palette, c.shiny]) {
				for (const colour of Object.values(palette)) expect(colour, c.id).toMatch(HEX);
			}
			expect(c.shiny, `${c.id} shiny should differ`).not.toEqual(c.palette);
		}
	});

	it('points hand-made art at a PNG file name, if there is any', () => {
		const badNames = CREATURES.filter((c) => c.art !== null && !/^[a-z0-9-]+\.png$/.test(c.art));
		expect(badNames.map((c) => c.id)).toEqual([]);
	});

	it('finds creatures by id', () => {
		expect(creatureById('C-01').name).toBe('Graphyte');
		expect(() => creatureById('X-99')).toThrow(RangeError);
	});
});

describe('creatures unlocked by synthesis', () => {
	const locked = CREATURES.filter((c) => c.unlockedBy);

	it('each name a real recipe, one creature per recipe', () => {
		for (const c of locked) expect(() => recipeById(c.unlockedBy!), c.id).not.toThrow();
		expect(new Set(locked.map((c) => c.unlockedBy)).size).toBe(locked.length);
		for (const r of RECIPES) {
			const c = creatureUnlockedBy(r.id);
			if (c) expect(c.unlockedBy).toBe(r.id);
		}
	});

	it('stay out of pulls until their compound is made', () => {
		const before = catalogFor({}).map((c) => c.id);
		for (const c of locked) expect(before, c.id).not.toContain(c.id);
		expect(catalogFor({ h2o: 1 }).map((c) => c.id)).toContain('H-03');
		expect(catalogFor(Object.fromEntries(locked.map((c) => [c.unlockedBy!, 1])))).toEqual(
			CREATURES
		);
	});

	it('are never Mythic or Legendary: synthesis can’t buy the top tiers', () => {
		for (const c of locked) expect(['legendary', 'mythic'], c.id).not.toContain(c.tier);
	});
});

describe('the real catalog in the engine', () => {
	it('can serve every pull: a creature in every tier, before and after unlocks', () => {
		expect(() => assertCatalog(catalogFor({}))).not.toThrow();
		expect(() => assertCatalog(CREATURES)).not.toThrow();
	});

	it('gives every creature a chance, and the chances add up to 1', () => {
		const odds = creatureOdds(CREATURES);
		expect(odds.size).toBe(CREATURES.length);
		for (const c of CREATURES) expect(odds.get(c.id), c.id).toBeGreaterThan(0);
		expect([...odds.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
	});

	it('weights creatures in a tier by family: before unlocks, the Rares go 8 : 11 : 2', () => {
		const odds = creatureOdds(catalogFor({}));
		expect(odds.get('C-03')).toBeCloseTo(0.1 * (8 / 21), 12);
		expect(odds.get('H-02')).toBeCloseTo(0.1 * (11 / 21), 12);
		expect(odds.get('O-02')).toBeCloseTo(0.1 * (2 / 21), 12);
		// Bolt Mite is the only Uncommon until synthesis unlocks more: every Uncommon pull.
		expect(odds.get('N-01')).toBeCloseTo(0.25, 12);
	});

	it('shares a tier with unlocked creatures, leaving every tier’s rate as published', () => {
		const odds = creatureOdds(catalogFor({ o3: 1 }));
		// Ozone Wisp (Oxygen, 2) joins the Rares: 8 : 11 : 2 : 2.
		expect(odds.get('O-04')).toBeCloseTo(0.1 * (2 / 23), 12);
		expect(odds.get('C-03')).toBeCloseTo(0.1 * (8 / 23), 12);
		const rare = ['C-03', 'H-02', 'O-02', 'O-04'].reduce((n, id) => n + (odds.get(id) ?? 0), 0);
		expect(rare).toBeCloseTo(0.1, 12);
	});

	it('lands on each creature at its published odds over 200,000 seeded pulls', () => {
		const N = 200_000;
		const odds = creatureOdds(CREATURES);
		const counts = new Map<string, number>();
		const rng = seededRng(1919);
		// Same state every time: plain odds, no pity or reservoir rewards.
		const steady: EngineState = { ...initialEngineState, pullCount: 1000 };
		for (let i = 0; i < N; i++) {
			const { creatureId } = pull(steady, rng, CREATURES).result;
			counts.set(creatureId, (counts.get(creatureId) ?? 0) + 1);
		}
		for (const [id, p] of odds) {
			const sd = Math.sqrt(N * p * (1 - p));
			expect(Math.abs((counts.get(id) ?? 0) - N * p), id).toBeLessThanOrEqual(5 * sd);
		}
	});
});
