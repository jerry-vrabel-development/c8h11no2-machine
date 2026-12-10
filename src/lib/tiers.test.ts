import { describe, expect, it } from 'vitest';
import { MOLECULE_RANGES, TIER_WEIGHTS } from './engine/engine.ts';
import {
	ANTICIPATION_SLIDER_MAX,
	TIERS,
	anticipationFromSlider,
	counterAfterTick,
	settleEndMs,
	settleTicks,
	tierByName
} from './tiers';

describe('tier presentation table', () => {
	it("covers exactly the engine's tiers, in the same order", () => {
		expect(TIERS.map((t) => t.name)).toEqual(TIER_WEIGHTS.map((t) => t.name));
	});

	it('caps settle ticks at 2–30', () => {
		for (const tier of TIERS) {
			expect(tier.maxTicks).toBeGreaterThanOrEqual(2);
			expect(tier.maxTicks).toBeLessThanOrEqual(30);
		}
	});
});

describe('settleTicks', () => {
	it('plays one tick per molecule, up to the tier cap', () => {
		expect(settleTicks(tierByName('common'), 1)).toBe(1);
		expect(settleTicks(tierByName('common'), 3)).toBe(2);
		expect(settleTicks(tierByName('mythic'), 480)).toBe(30);
	});

	it('never plays more ticks than molecules awarded, for every possible amount', () => {
		for (const tier of TIERS) {
			const { min, max } = MOLECULE_RANGES[tier.name];
			for (let m = min; m <= max; m++) expect(settleTicks(tier, m)).toBeLessThanOrEqual(m);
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
		expect(settleEndMs(tierByName('common'), 2)).toBe(880);
	});

	it('waits for the bloom when it outlasts the ticks (mythic)', () => {
		// ticks end at 3500 + 30 × 55 + 350 = 5500; bloom runs 6100
		expect(settleEndMs(tierByName('mythic'), 30)).toBe(6100);
	});
});

describe('counterAfterTick', () => {
	it('lands exactly on the award after the last tick, for every amount', () => {
		for (const tier of TIERS) {
			const { min, max } = MOLECULE_RANGES[tier.name];
			for (let m = min; m <= max; m++) {
				const ticks = settleTicks(tier, m);
				expect(counterAfterTick(40, m, ticks, ticks - 1)).toBe(40 + m);
			}
		}
	});

	it('never goes backwards between ticks', () => {
		let last = 0;
		for (let i = 0; i < 25; i++) {
			const value = counterAfterTick(0, 137, 25, i);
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
