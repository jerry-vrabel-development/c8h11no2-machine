import { describe, expect, it } from 'vitest';
import {
	ANTICIPATION_SLIDER_MAX,
	TIERS,
	TOTAL_WEIGHT,
	anticipationFromSlider,
	counterAfterTick,
	rollTier,
	settleEndMs,
	tierByName
} from './tiers';

/** A random() that always returns the value that lands on `index` of the table. */
const at = (index: number) => () => index / TOTAL_WEIGHT;

describe('tier table', () => {
	it('weights total 1000, so each weight reads as "per thousand pulls"', () => {
		expect(TOTAL_WEIGHT).toBe(1000);
	});

	it('goes from most to least common, with rewards growing', () => {
		for (let i = 1; i < TIERS.length; i++) {
			const prev = TIERS[i - 1]!;
			const cur = TIERS[i]!;
			expect(cur.weight).toBeLessThan(prev.weight);
			expect(cur.molecules).toBeGreaterThan(prev.molecules);
		}
	});

	it('caps settle ticks at 2–30 and never ticks more than molecules awarded', () => {
		for (const tier of TIERS) {
			expect(tier.ticks).toBeGreaterThanOrEqual(2);
			expect(tier.ticks).toBeLessThanOrEqual(30);
			expect(tier.ticks).toBeLessThanOrEqual(tier.molecules);
		}
	});
});

describe('rollTier', () => {
	it('maps the edges of each weight band to the right tier', () => {
		expect(rollTier(at(0)).name).toBe('common');
		expect(rollTier(at(599)).name).toBe('common');
		expect(rollTier(at(600)).name).toBe('uncommon');
		expect(rollTier(at(849)).name).toBe('uncommon');
		expect(rollTier(at(850)).name).toBe('rare');
		expect(rollTier(at(950)).name).toBe('epic');
		expect(rollTier(at(990)).name).toBe('legendary');
		expect(rollTier(at(998)).name).toBe('legendary');
		expect(rollTier(at(999)).name).toBe('mythic');
	});

	it('handles the largest value Math.random can return', () => {
		expect(rollTier(() => 0.9999999999999999).name).toBe('mythic');
	});

	it('throws when random() breaks its [0, 1) contract, instead of quietly returning common', () => {
		expect(() => rollTier(() => 1)).toThrow(RangeError);
	});
});

describe('tierByName', () => {
	it('finds every tier', () => {
		for (const tier of TIERS) expect(tierByName(tier.name)).toBe(tier);
	});
});

describe('settleEndMs', () => {
	it('waits for the ticks when they outlast the bloom (common)', () => {
		// 420 delay + 2 ticks × 55 + 350 tail = 880, longer than the 420 bloom
		expect(settleEndMs(tierByName('common'))).toBe(880);
	});

	it('waits for the bloom when it outlasts the ticks (mythic)', () => {
		// ticks end at 3500 + 30 × 55 + 350 = 5500; bloom runs 6100
		expect(settleEndMs(tierByName('mythic'))).toBe(6100);
	});
});

describe('counterAfterTick', () => {
	it('lands exactly on the award after the last tick', () => {
		for (const tier of TIERS) {
			expect(counterAfterTick(40, tier, tier.ticks - 1)).toBe(40 + tier.molecules);
		}
	});

	it('never goes backwards between ticks', () => {
		const tier = tierByName('legendary');
		let last = 0;
		for (let i = 0; i < tier.ticks; i++) {
			const value = counterAfterTick(0, tier, i);
			expect(value).toBeGreaterThanOrEqual(last);
			last = value;
		}
	});
});

describe('anticipationFromSlider', () => {
	it('treats 0 as "random"', () => {
		expect(anticipationFromSlider(0)).toBeNull();
	});

	it('maps 1 to 0.3s and the top of the slider to 1.5s', () => {
		expect(anticipationFromSlider(1)).toBeCloseTo(0.3);
		expect(anticipationFromSlider(ANTICIPATION_SLIDER_MAX)).toBeCloseTo(1.5);
	});
});
