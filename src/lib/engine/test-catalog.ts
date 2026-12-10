// A catalog for engine tests: one creature per atom family in every tier below
// Mythic (so family rates are exactly 8 : 11 : 1 : 2 within any tier), and two
// Dopamine Mythics. Ids read as `${family}-${tier}`.

import type { Catalog, Family, Tier } from './engine.ts';

const ATOM_FAMILIES: readonly Family[] = ['carbon', 'hydrogen', 'nitrogen', 'oxygen'];
const BELOW_MYTHIC: readonly Tier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const TEST_CATALOG: Catalog = [
	...BELOW_MYTHIC.flatMap((tier) =>
		ATOM_FAMILIES.map((family) => ({ id: `${family}-${tier}`, family, tier }))
	),
	{ id: 'M-1', family: 'dopamine', tier: 'mythic' },
	{ id: 'M-2', family: 'dopamine', tier: 'mythic' }
];
