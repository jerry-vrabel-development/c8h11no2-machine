// How each tier looks and sounds, and pull timing, from the v0.1 spike.
// Pure: no DOM, no audio. Which tier you get is the engine's job
// (src/lib/engine); drop rates live there, not here.

import type { Edition, Family, Tier } from './engine/engine.ts';

export type { Tier };

export interface TierDef {
	readonly name: Tier;
	readonly label: string;
	/**
	 * Most settle ticks this tier plays (2–30, to avoid listening fatigue). A
	 * pull plays one tick per molecule up to this cap; amounts come from the
	 * engine (MOLECULE_RANGES).
	 */
	readonly maxTicks: number;
	/** How long the bloom sound runs. */
	readonly bloomDurationMs: number;
	/** When the settle ticks start, measured from the reveal. */
	readonly tickDelayMs: number;
}

export const TIERS: readonly TierDef[] = [
	{
		name: 'common',
		label: 'COMMON',
		maxTicks: 2,
		bloomDurationMs: 420,
		tickDelayMs: 420
	},
	{
		name: 'uncommon',
		label: 'UNCOMMON',
		maxTicks: 6,
		bloomDurationMs: 650,
		tickDelayMs: 650
	},
	{
		name: 'rare',
		label: 'RARE',
		maxTicks: 15,
		bloomDurationMs: 1050,
		tickDelayMs: 1050
	},
	{
		name: 'epic',
		label: 'EPIC',
		maxTicks: 20,
		bloomDurationMs: 1550,
		tickDelayMs: 1550
	},
	{
		name: 'legendary',
		label: 'LEGENDARY',
		maxTicks: 25,
		bloomDurationMs: 3550,
		tickDelayMs: 2000
	},
	{
		name: 'mythic',
		label: 'MYTHIC',
		maxTicks: 30,
		bloomDurationMs: 6100,
		tickDelayMs: 3500
	}
];

/** Spacing between settle ticks; must match TICK_SPACING in audio.ts. */
export const TICK_SPACING_MS = 55;
/** Time the last tick's thump needs to finish. */
export const SETTLE_TAIL_MS = 350;

export function tierByName(name: Tier): TierDef {
	const tier = TIERS.find((t) => t.name === name);
	if (!tier) throw new RangeError(`Unknown tier: ${name}`);
	return tier;
}

/** Settle ticks for a pull: one per molecule, capped by the tier. */
export function settleTicks(tier: TierDef, molecules: number): number {
	return Math.max(1, Math.min(tier.maxTicks, molecules));
}

/** How long a pull takes from the reveal until the button comes back. */
export function settleEndMs(tier: TierDef, ticks: number): number {
	const ticksDuration = ticks * TICK_SPACING_MS + SETTLE_TAIL_MS;
	return Math.max(tier.bloomDurationMs, tier.tickDelayMs + ticksDuration);
}

/** Counter value shown after tick `tickIndex` (0-based) of `ticks`, counting up `molecules`. */
export function counterAfterTick(
	start: number,
	molecules: number,
	ticks: number,
	tickIndex: number
): number {
	return start + Math.round((molecules * (tickIndex + 1)) / ticks);
}

/** Debug slider: 0 means random; 1–150 maps linearly to 0.3–1.5 seconds. */
export const ANTICIPATION_SLIDER_MAX = 150;

export function anticipationFromSlider(value: number): number | null {
	if (value <= 0) return null;
	return 0.3 + ((value - 1) / (ANTICIPATION_SLIDER_MAX - 1)) * 1.2;
}

export const FAMILY_LABEL: Readonly<Record<Family, string>> = {
	carbon: 'Carbon',
	hydrogen: 'Hydrogen',
	nitrogen: 'Nitrogen',
	oxygen: 'Oxygen',
	dopamine: 'Dopamine'
};

export const EDITION_LABEL: Readonly<Record<Edition, string>> = {
	standard: 'Standard',
	first: 'First Edition',
	holo: 'Holo',
	shiny: 'Shiny',
	gold: 'Gold'
};

/**
 * How long a pull's anticipation lasts, in seconds: 70% short (0.3–0.6s), 30%
 * long (0.6–1.5s), as validated in the v0.1 audio spike. The sound and the
 * chamber's build-up both use this one number. Cosmetic, so Math.random is fine.
 */
export function pickAnticipationSeconds(random: () => number = Math.random): number {
	const between = (min: number, max: number) => min + random() * (max - min);
	return random() < 0.7 ? between(0.3, 0.6) : between(0.6, 1.5);
}
