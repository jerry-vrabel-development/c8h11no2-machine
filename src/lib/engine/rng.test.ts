import { describe, expect, it } from 'vitest';
import { cryptoRng, randomInt, seededRng, type Rng } from './rng.ts';

/** An Rng that returns the given values in order. */
const scripted = (...values: number[]): Rng => {
	let i = 0;
	return {
		uint32: () => {
			const v = values[i++];
			if (v === undefined) throw new Error('scripted Rng ran out of values');
			return v;
		}
	};
};

describe('randomInt', () => {
	it('maps a raw value into [0, n)', () => {
		expect(randomInt(scripted(7), 5)).toBe(2);
		expect(randomInt(scripted(0), 1000)).toBe(0);
	});

	it('rejects raw values in the uneven top slice, so no result is favoured', () => {
		// For n = 3, 2^32 % 3 = 1: the single value 2^32 - 1 would make 0 more
		// likely than 1 and 2. It is thrown away and the next value used.
		expect(randomInt(scripted(2 ** 32 - 1, 4), 3)).toBe(1);
	});

	it('accepts the largest value below the rejection limit', () => {
		expect(randomInt(scripted(2 ** 32 - 2), 3)).toBe((2 ** 32 - 2) % 3);
	});

	it('refuses an empty or fractional range', () => {
		expect(() => randomInt(scripted(1), 0)).toThrow(RangeError);
		expect(() => randomInt(scripted(1), 2.5)).toThrow(RangeError);
	});
});

describe('seededRng', () => {
	it('gives the same sequence for the same seed', () => {
		const a = seededRng(42);
		const b = seededRng(42);
		for (let i = 0; i < 100; i++) expect(a.uint32()).toBe(b.uint32());
	});

	it('gives different sequences for different seeds', () => {
		const a = seededRng(1);
		const b = seededRng(2);
		const same = Array.from({ length: 20 }, () => a.uint32() === b.uint32()).filter(Boolean);
		expect(same.length).toBeLessThan(2);
	});

	it('returns 32-bit unsigned integers', () => {
		const rng = seededRng(7);
		for (let i = 0; i < 1000; i++) {
			const v = rng.uint32();
			expect(Number.isInteger(v) && v >= 0 && v < 2 ** 32).toBe(true);
		}
	});

	it('spreads evenly over 10 buckets (chi-square, 100k draws)', () => {
		const rng = seededRng(2026);
		const counts = new Array<number>(10).fill(0);
		const n = 100_000;
		for (let i = 0; i < n; i++) counts[randomInt(rng, 10)]!++;
		const expected = n / 10;
		const chi2 = counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
		// 9 degrees of freedom: the 99.9th percentile is 27.9.
		expect(chi2).toBeLessThan(27.9);
	});
});

describe('cryptoRng', () => {
	it('returns 32-bit unsigned integers, past the end of its buffer', () => {
		const rng = cryptoRng();
		const seen = new Set<number>();
		for (let i = 0; i < 200; i++) {
			const v = rng.uint32();
			expect(Number.isInteger(v) && v >= 0 && v < 2 ** 32).toBe(true);
			seen.add(v);
		}
		// 200 draws from 2^32 values: a repeat would mean the buffer isn't refilling.
		expect(seen.size).toBe(200);
	});
});
