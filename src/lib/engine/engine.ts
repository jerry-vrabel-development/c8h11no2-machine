// The pull engine: tier, family and edition rolls plus the pity timer.
// Pure TypeScript with no DOM or framework imports (enforced by ESLint), so it
// can be unit-tested and reused by the v1.5 card game. Rules: GDD §2–4.

import { randomInt, type Rng } from './rng.ts';

export type Tier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type Family = 'carbon' | 'hydrogen' | 'nitrogen' | 'oxygen' | 'dopamine';
export type Edition = 'standard' | 'first' | 'holo' | 'shiny' | 'gold';

export interface Weighted<T extends string> {
	readonly name: T;
	readonly weight: number;
}

/** GDD §2, per thousand: 60% / 25% / 10% / 4% / 0.9% / 0.1%. */
export const TIER_WEIGHTS: readonly Weighted<Tier>[] = [
	{ name: 'common', weight: 600 },
	{ name: 'uncommon', weight: 250 },
	{ name: 'rare', weight: 100 },
	{ name: 'epic', weight: 40 },
	{ name: 'legendary', weight: 9 },
	{ name: 'mythic', weight: 1 }
];

/**
 * GDD §3: weighted by how many of each atom C₈H₁₁NO₂ has. The GDD's
 * percentages (36/50/4/9) are these counts rounded. Mythic is always the
 * Dopamine family (card bible: both Mythics are Dopamine), and Dopamine is
 * never anything but Mythic.
 */
export const ATOM_FAMILY_WEIGHTS: readonly Weighted<Exclude<Family, 'dopamine'>>[] = [
	{ name: 'carbon', weight: 8 },
	{ name: 'hydrogen', weight: 11 },
	{ name: 'nitrogen', weight: 1 },
	{ name: 'oxygen', weight: 2 }
];

/** GDD §4, per thousand: 90% / 8% / 1.5% / 0.5%. First Edition is handled separately. */
export const EDITION_WEIGHTS: readonly Weighted<Exclude<Edition, 'first'>>[] = [
	{ name: 'standard', weight: 900 },
	{ name: 'holo', weight: 80 },
	{ name: 'shiny', weight: 15 },
	{ name: 'gold', weight: 5 }
];

/** A Legendary or better is guaranteed after this many pulls without one. */
export const PITY_THRESHOLD = 100;

/** In a player's first this-many pulls, every Standard card is First Edition. */
export const FIRST_EDITION_PULLS = 100;

const LEGENDARY_OR_BETTER: ReadonlySet<Tier> = new Set(['legendary', 'mythic']);

/** What the engine remembers between pulls. Saved with the rest of the game state (#18). */
export interface EngineState {
	/** Pulls made so far. */
	readonly pullCount: number;
	/** Pulls in a row without a Legendary or Mythic. */
	readonly pityCounter: number;
}

export const initialEngineState: EngineState = { pullCount: 0, pityCounter: 0 };

/** One roll, recorded for transparency mode: the real number and the real odds. */
export interface RollRecord {
	readonly what: 'tier' | 'family' | 'edition';
	/** The integer rolled, in [0, outOf). Null when nothing was rolled (Mythic → Dopamine). */
	readonly roll: number | null;
	readonly outOf: number;
	readonly table: readonly Weighted<string>[];
	readonly result: string;
	/** Why the normal table didn't apply, if it didn't. */
	readonly note?: string;
}

export interface PullResult {
	/** 1-based number of this pull. */
	readonly pullNumber: number;
	readonly tier: Tier;
	readonly family: Family;
	readonly edition: Edition;
	/** True when the pity timer guaranteed this Legendary or Mythic. */
	readonly pity: boolean;
	readonly rolls: readonly RollRecord[];
}

/** Weighted pick. Exported for tests; `roll` is the value in [0, total). */
export function pickWeighted<T extends string>(
	table: readonly Weighted<T>[],
	roll: number
): Weighted<T> {
	let remaining = roll;
	for (const entry of table) {
		if (remaining < entry.weight) return entry;
		remaining -= entry.weight;
	}
	throw new RangeError(`roll ${roll} is outside the table total`);
}

export function totalWeight(table: readonly Weighted<string>[]): number {
	return table.reduce((sum, entry) => sum + entry.weight, 0);
}

function rollOn<T extends string>(
	rng: Rng,
	what: RollRecord['what'],
	table: readonly Weighted<T>[],
	note?: string
): { name: T; record: RollRecord } {
	const outOf = totalWeight(table);
	const roll = randomInt(rng, outOf);
	const { name } = pickWeighted(table, roll);
	const record: RollRecord = { what, roll, outOf, table, result: name, ...(note ? { note } : {}) };
	return { name, record };
}

function assertValidState(state: EngineState): void {
	for (const [key, value] of Object.entries(state)) {
		if (!Number.isInteger(value) || (value as number) < 0) {
			throw new RangeError(`EngineState.${key} must be a non-negative integer, got ${value}`);
		}
	}
}

/**
 * One pull. Returns the result and the next state; never mutates `state`.
 * Order (GDD §3–4): tier, then family within the tier, then edition.
 */
export function pull(state: EngineState, rng: Rng): { result: PullResult; state: EngineState } {
	assertValidState(state);
	const pullNumber = state.pullCount + 1;
	const rolls: RollRecord[] = [];

	// Tier. At the pity threshold only Legendary and Mythic are on the table,
	// keeping their 9:1 ratio.
	const pity = state.pityCounter >= PITY_THRESHOLD;
	const tierTable = pity
		? TIER_WEIGHTS.filter((t) => LEGENDARY_OR_BETTER.has(t.name))
		: TIER_WEIGHTS;
	const tierRoll = rollOn(
		rng,
		'tier',
		tierTable,
		pity ? `pity: ${state.pityCounter} pulls without a Legendary or Mythic` : undefined
	);
	const tier = tierRoll.name;
	rolls.push(tierRoll.record);

	// Family. Mythic is always Dopamine; nothing is rolled.
	let family: Family;
	if (tier === 'mythic') {
		family = 'dopamine';
		rolls.push({
			what: 'family',
			roll: null,
			outOf: 1,
			table: [{ name: 'dopamine', weight: 1 }],
			result: 'dopamine',
			note: 'Mythic is always the Dopamine family'
		});
	} else {
		const familyRoll = rollOn(rng, 'family', ATOM_FAMILY_WEIGHTS);
		family = familyRoll.name;
		rolls.push(familyRoll.record);
	}

	// Edition. During the first print run, Standard becomes First Edition.
	const editionRoll = rollOn(rng, 'edition', EDITION_WEIGHTS);
	const firstPrintRun = pullNumber <= FIRST_EDITION_PULLS;
	const edition: Edition =
		firstPrintRun && editionRoll.name === 'standard' ? 'first' : editionRoll.name;
	rolls.push(
		edition === 'first'
			? {
					...editionRoll.record,
					result: 'first',
					note: `pull ${pullNumber} of the first ${FIRST_EDITION_PULLS}: Standard becomes First Edition`
				}
			: editionRoll.record
	);

	return {
		result: { pullNumber, tier, family, edition, pity, rolls },
		state: {
			pullCount: pullNumber,
			pityCounter: LEGENDARY_OR_BETTER.has(tier) ? 0 : state.pityCounter + 1
		}
	};
}
