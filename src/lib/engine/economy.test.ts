import { describe, expect, it } from 'vitest';
import {
	FIRST_RESERVOIR,
	MOLECULE_RANGES,
	PITY_THRESHOLD,
	TIER_WEIGHTS,
	initialEngineState,
	pull as enginePull,
	reservoirTarget,
	type EngineState,
	type Tier
} from './engine.ts';
import { seededRng, type Rng } from './rng.ts';
import { TEST_CATALOG } from './test-catalog.ts';

const pull = (state: EngineState, rng: Parameters<typeof enginePull>[1]) =>
	enginePull(state, rng, TEST_CATALOG);

/** An Rng that returns the given raw values in order. */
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

/** The tier-roll value that lands on each tier (start of its band). */
const TIER_ROLL: Record<Tier, number> = {
	common: 0,
	uncommon: 600,
	rare: 850,
	epic: 950,
	legendary: 990,
	mythic: 999
};

/** Raw values for one pull of `tier` with molecule roll `m`: tier, creature, edition, molecules. */
const pullOf = (tier: Tier, m: number) => rolls(TIER_ROLL[tier], 0, 0, m);

const steady: EngineState = { ...initialEngineState, pullCount: 1000 };

describe('molecule ranges', () => {
	it('match GDD §5', () => {
		expect(MOLECULE_RANGES).toEqual({
			common: { min: 1, max: 3 },
			uncommon: { min: 4, max: 8 },
			rare: { min: 10, max: 20 },
			epic: { min: 25, max: 50 },
			legendary: { min: 75, max: 150 },
			mythic: { min: 250, max: 500 }
		});
	});

	it('award both ends of every range, inclusive', () => {
		for (const { name } of TIER_WEIGHTS) {
			const { min, max } = MOLECULE_RANGES[name];
			expect(pull(steady, pullOf(name, 0)).result.molecules, `${name} min`).toBe(min);
			expect(pull(steady, pullOf(name, max - min)).result.molecules, `${name} max`).toBe(max);
		}
	});

	it('record the roll for transparency mode', () => {
		const { result } = pull(steady, pullOf('rare', 7));
		expect(result.rolls.at(-1)).toMatchObject({
			what: 'molecules',
			roll: 7,
			outOf: 11,
			range: { min: 10, max: 20 },
			result: '17'
		});
	});

	it('average ≈7.09 a pull over 100,000 seeded pulls — not the GDD’s ≈6', () => {
		// Expected value and variance from the published tables.
		let mean = 0;
		let meanSq = 0;
		for (const { name, weight } of TIER_WEIGHTS) {
			const { min, max } = MOLECULE_RANGES[name];
			const n = max - min + 1;
			let s = 0;
			let s2 = 0;
			for (let k = min; k <= max; k++) {
				s += k;
				s2 += k * k;
			}
			mean += (weight / 1000) * (s / n);
			meanSq += (weight / 1000) * (s2 / n);
		}
		expect(mean).toBeCloseTo(7.0875, 4);

		const N = 100_000;
		const rng = seededRng(1510);
		let total = 0;
		for (let i = 0; i < N; i++) total += pull(steady, rng).result.molecules;
		const sd = Math.sqrt(meanSq - mean * mean);
		expect(Math.abs(total / N - mean)).toBeLessThanOrEqual((5 * sd) / Math.sqrt(N));
	});
});

describe('reservoirs', () => {
	it('need 10,000, then 1.5× the last each time', () => {
		expect([0, 1, 2, 3, 4].map(reservoirTarget)).toEqual([10_000, 15_000, 22_500, 33_750, 50_625]);
		expect(reservoirTarget(0)).toBe(FIRST_RESERVOIR);
	});

	it('fill exactly at the target, and owe a Mythic', () => {
		const before: EngineState = { ...steady, molecules: 9_999, reservoirLevel: 9_999 };
		const { result, state } = pull(before, pullOf('common', 0)); // +1
		expect(result.filledReservoir).toBe(1);
		expect(state).toMatchObject({
			molecules: 10_000,
			reservoirLevel: 0,
			reservoirsFilled: 1,
			mythicOwed: true
		});
	});

	it('stay unfilled one molecule short', () => {
		const before: EngineState = { ...steady, reservoirLevel: 9_998 };
		const { result, state } = pull(before, pullOf('common', 0));
		expect(result.filledReservoir).toBeNull();
		expect(state).toMatchObject({ reservoirLevel: 9_999, reservoirsFilled: 0, mythicOwed: false });
	});

	it('carry overflow into the next reservoir: molecules are never lost', () => {
		const before: EngineState = { ...steady, reservoirLevel: 9_990 };
		const { state } = pull(before, pullOf('rare', 10)); // +20
		expect(state).toMatchObject({ reservoirLevel: 10, reservoirsFilled: 1 });
	});

	it('size the second reservoir at 15,000', () => {
		const before: EngineState = { ...steady, reservoirsFilled: 1, reservoirLevel: 14_999 };
		const { result, state } = pull(before, pullOf('common', 0));
		expect(result.filledReservoir).toBe(2);
		expect(state.reservoirsFilled).toBe(2);
	});
});

describe('the guaranteed Mythic', () => {
	const owed: EngineState = { ...steady, reservoirsFilled: 1, mythicOwed: true, pityCounter: 40 };

	it('makes the next pull a Mythic without rolling for tier', () => {
		// No tier roll: only creature, edition and molecules.
		const { result, state } = pull(owed, rolls(0, 0, 0));
		expect(result).toMatchObject({
			tier: 'mythic',
			family: 'dopamine',
			reservoirReward: true,
			pity: false,
			molecules: 250
		});
		expect(result.rolls[0]).toMatchObject({ what: 'tier', roll: null });
		expect(result.rolls[0]?.note).toMatch(/reservoir #1/);
		expect(state.mythicOwed).toBe(false);
		expect(state.pityCounter).toBe(0);
	});

	it('comes before the pity timer, and settles it', () => {
		const both: EngineState = { ...owed, pityCounter: PITY_THRESHOLD };
		const { result, state } = pull(both, rolls(0, 0, 0));
		expect(result).toMatchObject({ tier: 'mythic', reservoirReward: true, pity: false });
		expect(state.pityCounter).toBe(0);
	});

	it('is owed again if the reward itself fills the next reservoir', () => {
		const nearlyFull: EngineState = { ...owed, reservoirLevel: 14_900 };
		const { result, state } = pull(nearlyFull, rolls(0, 0, 0)); // +250
		expect(result.filledReservoir).toBe(2);
		expect(state.mythicOwed).toBe(true);
	});

	it('refuses a state where mythicOwed is not a boolean', () => {
		const corrupt = { ...steady, mythicOwed: 'yes' } as unknown as EngineState;
		expect(() => pull(corrupt, rolls(0, 0, 0, 0))).toThrow(RangeError);
	});
});

describe('a new player, 100,000 seeded pulls', () => {
	it('keeps the books balanced and pays out every reservoir', () => {
		const rng = seededRng(15);
		let state = initialEngineState;
		let firstFill: number | null = null;
		let fills = 0;
		let rewards = 0;
		let owedNext = false;
		for (let i = 0; i < 100_000; i++) {
			const { result, state: next } = pull(state, rng);
			// Every filled reservoir is paid by the very next pull.
			expect(result.reservoirReward).toBe(owedNext);
			if (result.reservoirReward) rewards++;
			if (result.filledReservoir !== null) {
				fills++;
				firstFill ??= result.pullNumber;
			}
			owedNext = next.mythicOwed;
			state = next;
		}

		// Lifetime molecules = every filled reservoir + what's in the current one.
		let filledTotal = 0;
		for (let n = 0; n < state.reservoirsFilled; n++) filledTotal += reservoirTarget(n);
		expect(state.molecules).toBe(filledTotal + state.reservoirLevel);
		expect(state.reservoirLevel).toBeLessThan(reservoirTarget(state.reservoirsFilled));

		expect(fills).toBe(state.reservoirsFilled);
		expect(rewards).toBe(fills - (state.mythicOwed ? 1 : 0));
		expect(firstFill).not.toBeNull();

		// With pity, ≈0.574% of pulls are guaranteed Legendary/Mythic (0.99¹⁰⁰ / 63.76),
		// which lifts the average from 7.09 to ≈7.84: the first reservoir takes
		// ≈1,280 pulls (80% of players: 1,200–1,375), not the GDD's ~1,600.
		// This seed fills early, at pull 1,156.
		const pityShare = 0.99 ** 100 / 63.7628;
		const pityMean = 0.9 * 112.5 + 0.1 * 375;
		const effectiveMean = (1 - pityShare) * 7.0875 + pityShare * pityMean;
		expect(effectiveMean).toBeCloseTo(7.84, 2);
		const sd = 17.2; // per-pull standard deviation from the tables (see above)
		// 5σ, plus a little for the handful of reservoir Mythics on top.
		expect(Math.abs(state.molecules / 100_000 - effectiveMean)).toBeLessThan(
			(5 * sd) / Math.sqrt(100_000) + 0.05
		);
	});
});
