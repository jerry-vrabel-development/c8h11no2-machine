import { describe, expect, it } from 'vitest';
import { TIER_WEIGHTS } from './engine/engine.ts';
import {
	ANTICIPATION_SLIDER_MAX,
	TIERS,
	anticipationFromSlider,
	counterAfterTick,
	settleEndMs,
	tierByName
} from './tiers';

describe('tier presentation table', () => {
	it("covers exactly the engine's tiers, in the same order", () => {
		expect(TIERS.map((t) => t.name)).toEqual(TIER_WEIGHTS.map((t) => t.name));
	});

	it('gives more molecules as tiers get rarer', () => {
		for (let i = 1; i < TIERS.length; i++) {
			expect(TIERS[i]!.molecules).toBeGreaterThan(TIERS[i - 1]!.molecules);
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
