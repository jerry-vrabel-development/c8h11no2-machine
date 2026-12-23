// Synthesis: atoms from pulls, spent on recipes to make real compounds.
// Pure TypeScript, like the rest of the engine. Rules: docs/decisions.md,
// "Synthesis: atoms from pulls make real compounds" (2026-12-23).
//
// Every formula here is a real one, and every recipe balances: the atoms in
// equal the atoms out (checked by synthesis.test.ts). Most recipes just snap
// atoms together, which is not how chemistry works; the last three follow the
// body's real route to dopamine (phenylalanine → tyrosine → L-DOPA → dopamine).

import type { Family, Tier } from './engine.ts';

export type Atom = 'C' | 'H' | 'N' | 'O';
export const ATOM_KINDS: readonly Atom[] = ['C', 'H', 'N', 'O'];
export type Atoms = Readonly<Record<Atom, number>>;

export const NO_ATOMS: Atoms = { C: 0, H: 0, N: 0, O: 0 };

/** C₈H₁₁NO₂ itself. A Mythic (always Dopamine) gives one molecule's worth of atoms. */
export const DOPAMINE_ATOMS: Atoms = { C: 8, H: 11, N: 1, O: 2 };

/** Atoms a creature gives, by tier. Rarer creatures give more of their family's atom. */
export const ATOMS_BY_TIER: Readonly<Record<Exclude<Tier, 'mythic'>, number>> = {
	common: 1,
	uncommon: 1,
	rare: 3,
	epic: 5,
	legendary: 8
};

const FAMILY_ATOM: Readonly<Record<Exclude<Family, 'dopamine'>, Atom>> = {
	carbon: 'C',
	hydrogen: 'H',
	nitrogen: 'N',
	oxygen: 'O'
};

/** The atoms one pull gives: the creature's family atom × its tier's amount. No randomness. */
export function atomsForPull(family: Family, tier: Tier): Atoms {
	if (family === 'dopamine' || tier === 'mythic') return DOPAMINE_ATOMS;
	return { ...NO_ATOMS, [FAMILY_ATOM[family]]: ATOMS_BY_TIER[tier] };
}

export function addAtoms(a: Atoms, b: Atoms): Atoms {
	return { C: a.C + b.C, H: a.H + b.H, N: a.N + b.N, O: a.O + b.O };
}

/**
 * Counts the atoms in a formula written the usual way, e.g. 'CH3OH', 'CO(NH2)2'.
 * Only C, H, N and O are allowed.
 */
export function parseFormula(formula: string): Atoms {
	const counts: Record<Atom, number> = { ...NO_ATOMS };
	const stack: Record<Atom, number>[] = [counts];
	let i = 0;
	const readNumber = (): number => {
		const match = /^\d+/.exec(formula.slice(i));
		if (!match) return 1;
		i += match[0].length;
		return Number(match[0]);
	};
	while (i < formula.length) {
		const ch = formula[i]!;
		if (ch === '(') {
			stack.push({ ...NO_ATOMS });
			i++;
		} else if (ch === ')') {
			i++;
			const group = stack.pop();
			const outer = stack.at(-1);
			if (!group || !outer || stack.length === 0)
				throw new RangeError(`Unbalanced ) in ${formula}`);
			const n = readNumber();
			for (const atom of ATOM_KINDS) outer[atom] += group[atom] * n;
		} else if ((ATOM_KINDS as readonly string[]).includes(ch)) {
			i++;
			stack.at(-1)![ch as Atom] += readNumber();
		} else {
			throw new RangeError(`Unexpected '${ch}' in formula ${formula}`);
		}
	}
	if (stack.length !== 1) throw new RangeError(`Unbalanced ( in ${formula}`);
	return counts;
}

const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';
/** 'C9H11NO2' → 'C₉H₁₁NO₂' for display. */
export function subscript(formula: string): string {
	return formula.replace(/\d/g, (d) => SUBSCRIPT[Number(d)]!);
}

export interface Recipe {
	/** Also the id of the compound it makes. */
	readonly id: string;
	readonly name: string;
	/** The compound's formula, written the usual way (parseFormula reads it). */
	readonly formula: string;
	/** Atoms used up. */
	readonly atoms: Partial<Atoms>;
	/** Compounds used up (by id). */
	readonly compounds: readonly string[];
	/** Compounds given off besides the product (by id). */
	readonly byproducts: readonly string[];
	/** One line of real chemistry, shown once the compound is made. */
	readonly fact: string;
}

/** Atoms-only recipes use the product's own formula. */
function fromAtoms(id: string, name: string, formula: string, fact: string): Recipe {
	return {
		id,
		name,
		formula,
		atoms: parseFormula(formula),
		compounds: [],
		byproducts: [],
		fact
	};
}

/** Every recipe, simplest first. */
export const RECIPES: readonly Recipe[] = [
	fromAtoms('h2', 'Hydrogen gas', 'H2', 'The lightest gas there is. Stars are mostly this.'),
	fromAtoms('n2', 'Nitrogen gas', 'N2', 'About 78% of every breath, and it does nothing for you.'),
	fromAtoms('o2', 'Oxygen gas', 'O2', 'The other 21%. This one you need.'),
	fromAtoms('h2o', 'Water', 'H2O', 'Most of you, by weight.'),
	fromAtoms('ch4', 'Methane', 'CH4', 'Natural gas. Also cows.'),
	fromAtoms('nh3', 'Ammonia', 'NH3', 'Made by the million tonnes for fertiliser.'),
	fromAtoms('co2', 'Carbon dioxide', 'CO2', 'What you breathe out, and what plants breathe in.'),
	fromAtoms(
		'n2o',
		'Nitrous oxide',
		'N2O',
		'Laughing gas. Dentists use it, and it really can make you giggle.'
	),
	fromAtoms('o3', 'Ozone', 'O3', 'Three oxygens. High up, it blocks the sunlight that burns.'),
	fromAtoms(
		'h2o2',
		'Hydrogen peroxide',
		'H2O2',
		'Water with one oxygen too many. It fizzes on a cut.'
	),
	fromAtoms('methanol', 'Methanol', 'CH3OH', 'The simplest alcohol. Poisonous: never drink it.'),
	fromAtoms(
		'ethanol',
		'Ethanol',
		'C2H5OH',
		'The alcohol in drinks. One more carbon than methanol.'
	),
	fromAtoms(
		'urea',
		'Urea',
		'CO(NH2)2',
		'In 1828 Wöhler made it in a lab, showing life’s chemistry was ordinary chemistry.'
	),
	fromAtoms('glycine', 'Glycine', 'NH2CH2COOH', 'The simplest amino acid. Found in comet dust.'),
	fromAtoms('glucose', 'Glucose', 'C6H12O6', 'Blood sugar. What your brain runs on.'),
	fromAtoms('caffeine', 'Caffeine', 'C8H10N4O2', 'Blocks the signal that says you’re tired.'),
	fromAtoms(
		'phenylalanine',
		'Phenylalanine',
		'C9H11NO2',
		'An amino acid from food, and where your body starts making dopamine.'
	),
	{
		id: 'tyrosine',
		name: 'Tyrosine',
		formula: 'C9H11NO3',
		atoms: { O: 1 },
		compounds: ['phenylalanine'],
		byproducts: [],
		fact: 'Phenylalanine plus one oxygen. In the body an enzyme adds it, using O₂.'
	},
	{
		id: 'l-dopa',
		name: 'L-DOPA',
		formula: 'C9H11NO4',
		atoms: { O: 1 },
		compounds: ['tyrosine'],
		byproducts: [],
		fact: 'Tyrosine plus one more oxygen. Also a medicine for Parkinson’s disease.'
	},
	{
		id: 'dopamine',
		name: 'Dopamine',
		formula: 'C8H11NO2',
		atoms: {},
		compounds: ['l-dopa'],
		byproducts: ['co2'],
		fact: 'L-DOPA lets go of a CO₂, and what’s left is dopamine. The real last step.'
	}
];

export function recipeById(id: string): Recipe {
	const recipe = RECIPES.find((r) => r.id === id);
	if (!recipe) throw new RangeError(`No recipe ${id}`);
	return recipe;
}

/** The player's lab: atoms to spend, compounds held, and what they've found. */
export interface LabState {
	readonly atoms: Atoms;
	/** Compounds held now, by id (only ids above 0). */
	readonly stock: Readonly<Record<string, number>>;
	/** Compounds ever made, by id (only ids above 0). Made means the name is revealed. */
	readonly made: Readonly<Record<string, number>>;
	/** Recipes revealed so far, in the order they were found. A revealed recipe stays revealed. */
	readonly known: readonly string[];
}

export const emptyLab: LabState = { atoms: NO_ATOMS, stock: {}, made: {}, known: [] };

export function canMake(lab: LabState, recipe: Recipe): boolean {
	for (const atom of ATOM_KINDS) {
		if (lab.atoms[atom] < (recipe.atoms[atom] ?? 0)) return false;
	}
	const needed = countIds(recipe.compounds);
	for (const [id, n] of needed) if ((lab.stock[id] ?? 0) < n) return false;
	return true;
}

/**
 * Reveals recipes (formula shown, name hidden until made):
 * a recipe made only of atoms when you first have enough to make it;
 * one that uses compounds once you've made each of those compounds.
 */
export function revealRecipes(lab: LabState): LabState {
	const known = [...lab.known];
	for (const recipe of RECIPES) {
		if (known.includes(recipe.id)) continue;
		const reveal =
			recipe.compounds.length === 0
				? canMake(lab, recipe)
				: recipe.compounds.every((id) => (lab.made[id] ?? 0) > 0);
		if (reveal) known.push(recipe.id);
	}
	return known.length === lab.known.length ? lab : { ...lab, known };
}

/** The lab after a pull's atoms arrive. */
export function receiveAtoms(lab: LabState, atoms: Atoms): LabState {
	return revealRecipes({ ...lab, atoms: addAtoms(lab.atoms, atoms) });
}

/** Makes one of `recipeId`. Throws RangeError if the lab can't. Never mutates `lab`. */
export function synthesize(lab: LabState, recipeId: string): LabState {
	const recipe = recipeById(recipeId);
	if (!lab.known.includes(recipeId)) throw new RangeError(`${recipeId} hasn't been found yet`);
	if (!canMake(lab, recipe)) throw new RangeError(`Not enough to make ${recipeId}`);
	const atoms = { ...lab.atoms };
	for (const atom of ATOM_KINDS) atoms[atom] -= recipe.atoms[atom] ?? 0;
	const stock = { ...lab.stock };
	for (const id of recipe.compounds) {
		stock[id] = (stock[id] ?? 0) - 1;
		if (stock[id] === 0) delete stock[id];
	}
	const made = { ...lab.made };
	for (const id of [recipe.id, ...recipe.byproducts]) {
		stock[id] = (stock[id] ?? 0) + 1;
		made[id] = (made[id] ?? 0) + 1;
	}
	return revealRecipes({ ...lab, atoms, stock, made });
}

/** Throws RangeError unless `lab` is a well-formed LabState. Used on anything loaded from storage. */
export function assertLab(lab: LabState): void {
	if (typeof lab !== 'object' || lab === null) throw new RangeError('Lab must be an object');
	const nonNegativeInt = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
	if (typeof lab.atoms !== 'object' || lab.atoms === null) {
		throw new RangeError('Lab.atoms is missing');
	}
	for (const atom of ATOM_KINDS) {
		if (!nonNegativeInt(lab.atoms[atom])) throw new RangeError(`Lab.atoms.${atom} is invalid`);
	}
	for (const key of ['stock', 'made'] as const) {
		const counts = lab[key];
		if (typeof counts !== 'object' || counts === null)
			throw new RangeError(`Lab.${key} is missing`);
		for (const [id, n] of Object.entries(counts)) {
			recipeById(id);
			if (!nonNegativeInt(n) || n === 0) throw new RangeError(`Lab.${key}.${id} is invalid`);
		}
	}
	if (!Array.isArray(lab.known)) throw new RangeError('Lab.known is missing');
	for (const id of lab.known as readonly unknown[]) {
		if (typeof id !== 'string') throw new RangeError('Lab.known must hold recipe ids');
		recipeById(id);
	}
}

function countIds(ids: readonly string[]): Map<string, number> {
	const counts = new Map<string, number>();
	for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
	return counts;
}
