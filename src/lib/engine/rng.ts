// Randomness for the engine. Pure: no DOM, no platform APIs beyond Web Crypto.
//
// Every roll is an unbiased integer in [0, n). The app uses `cryptoRng()`
// (tech spec: crypto.getRandomValues, never Math.random); tests and replays
// use `seededRng(seed)`, which gives the same sequence for the same seed.

/** A source of uniformly distributed 32-bit unsigned integers. */
export interface Rng {
	uint32(): number;
}

const TWO_32 = 2 ** 32;

/**
 * Unbiased integer in [0, n). Uses rejection sampling: `x % n` alone would
 * favour small results whenever n doesn't divide 2^32.
 */
export function randomInt(rng: Rng, n: number): number {
	if (!Number.isInteger(n) || n < 1 || n > TWO_32) {
		throw new RangeError(`randomInt: n must be an integer in [1, 2^32], got ${n}`);
	}
	const limit = TWO_32 - (TWO_32 % n);
	for (;;) {
		const x = rng.uint32();
		if (x < limit) return x % n;
	}
}

/** Web Crypto randomness, buffered so each roll isn't a separate call. */
export function cryptoRng(): Rng {
	const buffer = new Uint32Array(64);
	let index = buffer.length;
	return {
		uint32() {
			if (index === buffer.length) {
				crypto.getRandomValues(buffer);
				index = 0;
			}
			// Always defined: index is within the buffer.
			return buffer[index++]!;
		}
	};
}

/**
 * Seeded generator (SFC32, Chris Doty-Humphrey's Small Fast Counting RNG).
 * Small, fast, and passes the PractRand statistical tests; not for secrets.
 */
export function seededRng(seed: number): Rng {
	// Spread the seed across the state, then discard the first outputs.
	let a = 0x9e3779b9;
	let b = 0x243f6a88;
	let c = 0xb7e15162;
	let d = seed >>> 0;
	const next = (): number => {
		const t = (((a + b) >>> 0) + d) >>> 0;
		d = (d + 1) >>> 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) >>> 0;
		c = ((c << 21) | (c >>> 11)) >>> 0;
		c = (c + t) >>> 0;
		return t;
	};
	for (let i = 0; i < 15; i++) next();
	return { uint32: next };
}
