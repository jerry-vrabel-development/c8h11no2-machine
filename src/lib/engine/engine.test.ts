import { describe, expect, it } from 'vitest';
import {
	FAMILY_WEIGHTS,
	assertCatalog,
	EDITION_WEIGHTS,
	FIRST_EDITION_PULLS,
	PITY_THRESHOLD,
	TIER_WEIGHTS,
	initialEngineState,
	pickWeighted,
	pull as enginePull,
	totalWeight,
	type EngineState,
	type PullResult,
	type Weighted
} from './engine.ts';
import { seededRng, type Rng } from './rng.ts';
import { TEST_CATALOG } from './test-catalog.ts';

const pull = (
	state: EngineState,
	rng: Parameters<typeof enginePull>[1],
	catalog: Parameters<typeof enginePull>[2] = TEST_CATALOG
) => enginePull(state, rng, catalog);

/** An Rng whose raw values land on the given in-range rolls (each value < 1000 here). */
const rolls = (...values: number[]): Rng => {
	let i = 0;
	return {
		uint32: () => {
			const v = values[i++];
			if (v === undefined) throw new Error('ran out of rolls');
			return v;
		}
	};
};

/** Past the first print run, with no pity pending: plain published odds. */
const steady: EngineState = { ...initialEngineState, pullCount: 1000, pityCounter: 0 };

/** Shares of each name in `table` among `results`. */
function shares<T extends string>(table: readonly Weighted<T>[], results: readonly T[]) {
	const counts = new Map<T, number>(table.map((e) => [e.name, 0]));
	for (const r of results) counts.set(r, (counts.get(r) ?? 0) + 1);
	return counts;
}

/**
 * Asserts `count` out of `n` is within 5 standard deviations of probability `p`.
 * With a fixed seed the test can't flake; the bound says how close is close enough.
 */
function expectRate(count: number, n: number, p: number, label: string) {
	const sd = Math.sqrt(n * p * (1 - p));
	const expected = n * p;
	expect(
		Math.abs(count - expected),
		`${label}: ${count} of ${n}, expected ≈${expected.toFixed(0)}`
	).toBeLessThanOrEqual(5 * sd);
}

describe('tables', () => {
	it('tiers total 1000 and match GDD §2 (60 / 25 / 10 / 4 / 0.9 / 0.1%)', () => {
		expect(totalWeight(TIER_WEIGHTS)).toBe(1000);
		expect(TIER_WEIGHTS.map((t) => t.weight / 10)).toEqual([60, 25, 10, 4, 0.9, 0.1]);
	});

	it('weights families by the atom counts of C₈H₁₁NO₂ (Dopamine 1, Mythic only)', () => {
		expect(FAMILY_WEIGHTS).toEqual({
			carbon: 8,
			hydrogen: 11,
			nitrogen: 1,
			oxygen: 2,
			dopamine: 1
		});
	});

	it('editions total 1000 and match GDD §4 (90 / 8 / 1.5 / 0.5%)', () => {
		expect(totalWeight(EDITION_WEIGHTS)).toBe(1000);
		expect(EDITION_WEIGHTS.map((e) => e.weight / 10)).toEqual([90, 8, 1.5, 0.5]);
	});
});

describe('pickWeighted', () => {
	it('maps the edges of each band', () => {
		expect(pickWeighted(TIER_WEIGHTS, 0).name).toBe('common');
		expect(pickWeighted(TIER_WEIGHTS, 599).name).toBe('common');
		expect(pickWeighted(TIER_WEIGHTS, 600).name).toBe('uncommon');
		expect(pickWeighted(TIER_WEIGHTS, 989).name).toBe('epic');
		expect(pickWeighted(TIER_WEIGHTS, 990).name).toBe('legendary');
		expect(pickWeighted(TIER_WEIGHTS, 999).name).toBe('mythic');
	});

	it('refuses a roll past the total', () => {
		expect(() => pickWeighted(TIER_WEIGHTS, 1000)).toThrow(RangeError);
	});
});

describe('pull: one roll at a time', () => {
	it('rolls tier, creature, edition, then molecules, and records each roll', () => {
		// tier 700 → uncommon; family 10 → hydrogen (8–18); edition 950 → holo (900–979)
		const { result } = pull(steady, rolls(700, 10, 950, 0));
		expect(result).toMatchObject({
			tier: 'uncommon',
			family: 'hydrogen',
			edition: 'holo',
			pity: false
		});
		expect(result.rolls.map((r) => [r.what, r.roll, r.outOf, r.result])).toEqual([
			['tier', 700, 1000, 'uncommon'],
			['creature', 10, 22, 'hydrogen-uncommon'],
			['edition', 950, 1000, 'holo'],
			['molecules', 0, 5, '4'] // uncommon is 4–8: five outcomes, roll 0 → 4
		]);
	});

	it('picks between the Mythics, which are all Dopamine', () => {
		const { result } = pull(steady, rolls(999, 1, 0, 0));
		expect(result).toMatchObject({ tier: 'mythic', creatureId: 'M-2', family: 'dopamine' });
		expect(result.rolls[1]).toMatchObject({ what: 'creature', roll: 1, outOf: 2, result: 'M-2' });
		expect(result.edition).toBe('standard');
	});

	it('never gives Dopamine below Mythic', () => {
		const rng = seededRng(3);
		let state = steady;
		for (let i = 0; i < 20_000; i++) {
			const next = pull(state, rng);
			if (next.result.tier !== 'mythic') expect(next.result.family).not.toBe('dopamine');
			state = next.state;
		}
	});

	it('does not change the state it was given', () => {
		const state = { ...initialEngineState, pullCount: 5, pityCounter: 5 };
		pull(state, rolls(0, 0, 0, 0));
		expect(state).toEqual({ ...initialEngineState, pullCount: 5, pityCounter: 5 });
	});

	it('refuses a corrupt state', () => {
		expect(() =>
			pull({ ...initialEngineState, pullCount: -1, pityCounter: 0 }, rolls(0, 0, 0, 0))
		).toThrow(RangeError);
		expect(() =>
			pull({ ...initialEngineState, pullCount: 0, pityCounter: 1.5 }, rolls(0, 0, 0, 0))
		).toThrow(RangeError);
	});
});

describe('First Edition', () => {
	it('replaces Standard in the first 100 pulls', () => {
		const first = pull(initialEngineState, rolls(0, 0, 0, 0));
		expect(first.result.pullNumber).toBe(1);
		expect(first.result.edition).toBe('first');
		expect(first.result.rolls[2]?.note).toMatch(/First Edition/);

		const hundredth = pull(
			{ ...initialEngineState, pullCount: 99, pityCounter: 0 },
			rolls(0, 0, 0, 0)
		);
		expect(hundredth.result.pullNumber).toBe(FIRST_EDITION_PULLS);
		expect(hundredth.result.edition).toBe('first');
	});

	it('stops after pull 100', () => {
		const next = pull({ ...initialEngineState, pullCount: 100, pityCounter: 0 }, rolls(0, 0, 0, 0));
		expect(next.result.pullNumber).toBe(101);
		expect(next.result.edition).toBe('standard');
	});

	it('leaves Holo, Shiny and Gold alone during the first print run', () => {
		expect(pull(initialEngineState, rolls(0, 0, 900, 0)).result.edition).toBe('holo');
		expect(pull(initialEngineState, rolls(0, 0, 980, 0)).result.edition).toBe('shiny');
		expect(pull(initialEngineState, rolls(0, 0, 995, 0)).result.edition).toBe('gold');
	});
});

describe('pity timer', () => {
	it('counts pulls without a Legendary or Mythic, and resets on one', () => {
		let state = initialEngineState;
		state = pull(state, rolls(0, 0, 0, 0)).state; // common
		state = pull(state, rolls(960, 0, 0, 0)).state; // epic
		expect(state.pityCounter).toBe(2);
		state = pull(state, rolls(990, 0, 0, 0)).state; // legendary
		expect(state.pityCounter).toBe(0);
	});

	it('does not trigger at 99 pulls without one', () => {
		const { result } = pull(
			{ ...initialEngineState, pullCount: 500, pityCounter: PITY_THRESHOLD - 1 },
			rolls(0, 0, 0, 0)
		);
		expect(result.pity).toBe(false);
		expect(result.tier).toBe('common');
	});

	it('guarantees a Legendary or Mythic after 100, at their 9:1 ratio', () => {
		const pending: EngineState = {
			...initialEngineState,
			pullCount: 500,
			pityCounter: PITY_THRESHOLD
		};
		const legendary = pull(pending, rolls(0, 0, 0, 0));
		expect(legendary.result).toMatchObject({ tier: 'legendary', pity: true });
		expect(legendary.result.rolls[0]).toMatchObject({ outOf: 10, roll: 0 });
		expect(legendary.result.rolls[0]?.note).toMatch(/pity/);
		expect(legendary.state.pityCounter).toBe(0);

		const mythic = pull(pending, rolls(9, 0, 0, 0));
		expect(mythic.result).toMatchObject({ tier: 'mythic', family: 'dopamine', pity: true });
	});
});

describe('100,000 seeded pulls', () => {
	const N = 100_000;

	it('match the published tier, family and edition rates (pity held off)', () => {
		const rng = seededRng(20261210);
		const results: PullResult[] = [];
		for (let i = 0; i < N; i++) results.push(pull(steady, rng).result);

		const tiers = shares(
			TIER_WEIGHTS,
			results.map((r) => r.tier)
		);
		for (const t of TIER_WEIGHTS) expectRate(tiers.get(t.name)!, N, t.weight / 1000, t.name);

		const atomPulls = results.filter((r) => r.tier !== 'mythic');
		// The test catalog has one creature per atom family in each tier, so
		// family shares follow the atom counts exactly: 8 : 11 : 1 : 2 out of 22.
		const atomFamilies = (['carbon', 'hydrogen', 'nitrogen', 'oxygen'] as const).map((name) => ({
			name,
			weight: FAMILY_WEIGHTS[name]
		}));
		const families = shares(
			atomFamilies,
			atomPulls.map((r) => r.family as (typeof atomFamilies)[number]['name'])
		);
		for (const f of atomFamilies) {
			expectRate(families.get(f.name)!, atomPulls.length, f.weight / 22, f.name);
		}

		const editions = shares(
			EDITION_WEIGHTS,
			results.map((r) => r.edition as (typeof EDITION_WEIGHTS)[number]['name'])
		);
		for (const e of EDITION_WEIGHTS) expectRate(editions.get(e.name)!, N, e.weight / 1000, e.name);
	});

	it('in sequence from a new player: no drought over 100, and the real Legendary+ rate is ~1.57%', () => {
		// With pity, a cycle ends at the first Legendary+ or at pull 101, so the
		// expected cycle is Σₖ₌₁¹⁰⁰ k·0.01·0.99ᵏ⁻¹ + 101·0.99¹⁰⁰ ≈ 63.76 pulls:
		// an effective rate of 1/63.76 ≈ 1.568%, not the published 1%.
		const q = 0.99;
		let expectedCycle = 101 * q ** 100;
		for (let k = 1; k <= 100; k++) expectedCycle += k * 0.01 * q ** (k - 1);
		const effectiveRate = 1 / expectedCycle;
		expect(effectiveRate).toBeCloseTo(0.01568, 4);

		const rng = seededRng(42);
		let state = initialEngineState;
		let drought = 0;
		let longestDrought = 0;
		let legendaryPlus = 0;
		let pityHits = 0;
		let firstEditions = 0;
		for (let i = 0; i < N; i++) {
			const { result, state: next } = pull(state, rng);
			state = next;
			if (result.edition === 'first') firstEditions++;
			if (result.tier === 'legendary' || result.tier === 'mythic') {
				legendaryPlus++;
				if (result.pity) pityHits++;
				drought = 0;
			} else {
				drought++;
				longestDrought = Math.max(longestDrought, drought);
			}
		}

		expect(state.pullCount).toBe(N);
		expect(longestDrought).toBeLessThanOrEqual(PITY_THRESHOLD);
		expect(longestDrought).toBe(PITY_THRESHOLD); // the timer does fire in a run this long
		expectRate(legendaryPlus, N, effectiveRate, 'legendary+');
		// About 0.99¹⁰⁰ ≈ 37% of cycles end in a pity pull.
		expectRate(pityHits, legendaryPlus, q ** 100, 'pity share of legendary+');
		// First Edition only in pulls 1–100, where it replaces Standard (90%).
		expect(firstEditions).toBeGreaterThan(70);
		expect(firstEditions).toBeLessThanOrEqual(FIRST_EDITION_PULLS);
	});
});

describe('the catalog', () => {
	it('must have a creature in every tier', () => {
		const noRares = TEST_CATALOG.filter((c) => c.tier !== 'rare');
		expect(() => assertCatalog(noRares)).toThrow(/rare/);
		expect(() => pull(steady, rolls(850, 0, 0, 0), noRares)).toThrow(RangeError);
	});

	it('refuses duplicate ids, and Dopamine outside Mythic', () => {
		expect(() => assertCatalog([...TEST_CATALOG, TEST_CATALOG[0]!])).toThrow(/Duplicate/);
		expect(() =>
			assertCatalog([...TEST_CATALOG, { id: 'D-9', family: 'dopamine', tier: 'rare' }])
		).toThrow(/Dopamine/);
	});

	it('records which creature each pull gave', () => {
		const { result } = pull(steady, rolls(850, 19, 0, 0));
		// Rare table: carbon 0–7, hydrogen 8–18, nitrogen 19, oxygen 20–21.
		expect(result).toMatchObject({ creatureId: 'nitrogen-rare', family: 'nitrogen', tier: 'rare' });
	});
});
