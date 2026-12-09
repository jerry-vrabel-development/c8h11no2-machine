// Tier table and pull timing, carried over unchanged from the v0.1 spike.
// Pure: no DOM, no audio. The real engine (crypto RNG, families, editions,
// pity timer) replaces `rollTier` in #14.

export type Tier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface TierDef {
	readonly name: Tier;
	readonly label: string;
	/** Relative weight out of the table total (1000). */
	readonly weight: number;
	/** Molecules awarded. */
	readonly molecules: number;
	/** Settle ticks played; capped at 2–30 regardless of molecules. */
	readonly ticks: number;
	/** How long the bloom sound runs. */
	readonly bloomDurationMs: number;
	/** When the settle ticks start, measured from the reveal. */
	readonly tickDelayMs: number;
}

export const TIERS: readonly TierDef[] = [
	{
		name: 'common',
		label: 'COMMON',
		weight: 600,
		molecules: 2,
		ticks: 2,
		bloomDurationMs: 420,
		tickDelayMs: 420
	},
	{
		name: 'uncommon',
		label: 'UNCOMMON',
		weight: 250,
		molecules: 6,
		ticks: 6,
		bloomDurationMs: 650,
		tickDelayMs: 650
	},
	{
		name: 'rare',
		label: 'RARE',
		weight: 100,
		molecules: 15,
		ticks: 15,
		bloomDurationMs: 1050,
		tickDelayMs: 1050
	},
	{
		name: 'epic',
		label: 'EPIC',
		weight: 40,
		molecules: 35,
		ticks: 20,
		bloomDurationMs: 1550,
		tickDelayMs: 1550
	},
	{
		name: 'legendary',
		label: 'LEGENDARY',
		weight: 9,
		molecules: 100,
		ticks: 25,
		bloomDurationMs: 3550,
		tickDelayMs: 2000
	},
	{
		name: 'mythic',
		label: 'MYTHIC',
		weight: 1,
		molecules: 350,
		ticks: 30,
		bloomDurationMs: 6100,
		tickDelayMs: 3500
	}
];

export const TOTAL_WEIGHT = TIERS.reduce((sum, t) => sum + t.weight, 0);

/** Spacing between settle ticks; must match TICK_SPACING in audio.ts. */
export const TICK_SPACING_MS = 55;
/** Time the last tick's thump needs to finish. */
export const SETTLE_TAIL_MS = 350;

/**
 * Weighted pick from TIERS. `random` returns a number in [0, 1), like
 * Math.random; it's a parameter so tests can control it.
 */
export function rollTier(random: () => number = Math.random): TierDef {
	let roll = Math.floor(random() * TOTAL_WEIGHT);
	for (const tier of TIERS) {
		if (roll < tier.weight) return tier;
		roll -= tier.weight;
	}
	// Only reachable if random() breaks its [0, 1) contract.
	throw new RangeError('random() must return a number in [0, 1)');
}

export function tierByName(name: Tier): TierDef {
	const tier = TIERS.find((t) => t.name === name);
	if (!tier) throw new RangeError(`Unknown tier: ${name}`);
	return tier;
}

/** How long a pull takes from the reveal until the button comes back. */
export function settleEndMs(tier: TierDef): number {
	const ticksDuration = tier.ticks * TICK_SPACING_MS + SETTLE_TAIL_MS;
	return Math.max(tier.bloomDurationMs, tier.tickDelayMs + ticksDuration);
}

/** Counter value shown after tick `tickIndex` (0-based) of a pull. */
export function counterAfterTick(start: number, tier: TierDef, tickIndex: number): number {
	const progress = (tickIndex + 1) / tier.ticks;
	return start + Math.round(tier.molecules * progress);
}

/** Debug slider: 0 means random; 1–150 maps linearly to 0.3–1.5 seconds. */
export const ANTICIPATION_SLIDER_MAX = 150;

export function anticipationFromSlider(value: number): number | null {
	if (value <= 0) return null;
	return 0.3 + ((value - 1) / (ANTICIPATION_SLIDER_MAX - 1)) * 1.2;
}
