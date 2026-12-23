import { describe, expect, it } from 'vitest';
import {
	ATOM_KINDS,
	DOPAMINE_ATOMS,
	NO_ATOMS,
	RECIPES,
	addAtoms,
	assertLab,
	atomsForPull,
	canMake,
	emptyLab,
	parseFormula,
	receiveAtoms,
	recipeById,
	revealRecipes,
	subscript,
	synthesize,
	type Atoms,
	type LabState
} from './synthesis.ts';

const atoms = (a: Partial<Atoms>): Atoms => ({ ...NO_ATOMS, ...a });

describe('parseFormula', () => {
	it('counts atoms, including repeats and brackets', () => {
		expect(parseFormula('H2O')).toEqual(atoms({ H: 2, O: 1 }));
		expect(parseFormula('CH3OH')).toEqual(atoms({ C: 1, H: 4, O: 1 }));
		expect(parseFormula('CO(NH2)2')).toEqual(atoms({ C: 1, H: 4, N: 2, O: 1 }));
		expect(parseFormula('C8H11NO2')).toEqual(DOPAMINE_ATOMS);
	});

	it('rejects anything it can’t read', () => {
		expect(() => parseFormula('NaCl')).toThrow(RangeError);
		expect(() => parseFormula('CO(NH2')).toThrow(/Unbalanced/);
		expect(() => parseFormula('CO)2')).toThrow(/Unbalanced/);
	});

	it('writes subscripts for display', () => {
		expect(subscript('C8H11NO2')).toBe('C₈H₁₁NO₂');
	});
});

describe('the recipes', () => {
	it('have unique ids', () => {
		expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
	});

	it('balance: atoms in equal atoms out, product plus by-products', () => {
		for (const recipe of RECIPES) {
			let input = atoms(recipe.atoms);
			for (const id of recipe.compounds)
				input = addAtoms(input, parseFormula(recipeById(id).formula));
			let output = parseFormula(recipe.formula);
			for (const id of recipe.byproducts)
				output = addAtoms(output, parseFormula(recipeById(id).formula));
			expect(input, recipe.id).toEqual(output);
		}
	});

	it('use real formulas (checked against standard references)', () => {
		const hill = (id: string) => {
			const a = parseFormula(recipeById(id).formula);
			return ATOM_KINDS.map((k) => (a[k] ? `${k}${a[k] > 1 ? a[k] : ''}` : '')).join('');
		};
		expect(hill('glucose')).toBe('C6H12O6');
		expect(hill('caffeine')).toBe('C8H10N4O2');
		expect(hill('glycine')).toBe('C2H5NO2');
		expect(hill('urea')).toBe('CH4N2O');
		expect(hill('phenylalanine')).toBe('C9H11NO2');
		expect(hill('tyrosine')).toBe('C9H11NO3');
		expect(hill('l-dopa')).toBe('C9H11NO4');
		expect(hill('dopamine')).toBe('C8H11NO2');
	});

	it('only use compounds that have a recipe of their own', () => {
		for (const recipe of RECIPES) {
			for (const id of [...recipe.compounds, ...recipe.byproducts])
				expect(() => recipeById(id)).not.toThrow();
		}
	});
});

describe('atomsForPull', () => {
	it('gives the family’s atom, more for rarer tiers', () => {
		expect(atomsForPull('carbon', 'common')).toEqual(atoms({ C: 1 }));
		expect(atomsForPull('nitrogen', 'uncommon')).toEqual(atoms({ N: 1 }));
		expect(atomsForPull('oxygen', 'rare')).toEqual(atoms({ O: 3 }));
		expect(atomsForPull('carbon', 'epic')).toEqual(atoms({ C: 5 }));
		expect(atomsForPull('hydrogen', 'legendary')).toEqual(atoms({ H: 8 }));
	});

	it('gives a whole dopamine molecule’s atoms for a Mythic', () => {
		expect(atomsForPull('dopamine', 'mythic')).toEqual(DOPAMINE_ATOMS);
	});
});

describe('revealing recipes', () => {
	it('reveals an atoms-only recipe once you could make it, and keeps it revealed', () => {
		let lab = receiveAtoms(emptyLab, atoms({ H: 1 }));
		expect(lab.known).toEqual([]);
		lab = receiveAtoms(lab, atoms({ H: 1 }));
		expect(lab.known).toEqual(['h2']);
		lab = synthesize(lab, 'h2');
		expect(lab.atoms.H).toBe(0);
		expect(lab.known).toContain('h2');
	});

	it('reveals a compound recipe once its ingredients have been made', () => {
		let lab = receiveAtoms(emptyLab, atoms({ C: 9, H: 11, N: 1, O: 2 }));
		expect(lab.known).toContain('phenylalanine');
		expect(lab.known).not.toContain('tyrosine');
		lab = synthesize(lab, 'phenylalanine');
		expect(lab.known).toContain('tyrosine');
		expect(lab.known).not.toContain('l-dopa');
	});

	it('returns the same object when nothing new is revealed', () => {
		expect(revealRecipes(emptyLab)).toBe(emptyLab);
	});
});

describe('synthesize', () => {
	it('makes dopamine the body’s way, giving off CO₂', () => {
		let lab = receiveAtoms(emptyLab, atoms({ C: 9, H: 11, N: 1, O: 4 }));
		lab = synthesize(lab, 'phenylalanine');
		lab = synthesize(lab, 'tyrosine');
		lab = synthesize(lab, 'l-dopa');
		lab = synthesize(lab, 'dopamine');
		expect(lab.atoms).toEqual(NO_ATOMS);
		expect(lab.stock).toEqual({ dopamine: 1, co2: 1 });
		expect(lab.made).toEqual({ phenylalanine: 1, tyrosine: 1, 'l-dopa': 1, dopamine: 1, co2: 1 });
	});

	it('refuses what you can’t afford or haven’t found, and never mutates', () => {
		const lab = receiveAtoms(emptyLab, atoms({ H: 2 }));
		const before = structuredClone(lab);
		expect(() => synthesize(lab, 'h2o')).toThrow(/found/);
		expect(() => synthesize({ ...lab, known: ['h2o'] }, 'h2o')).toThrow(/enough/);
		expect(() => synthesize(lab, 'gold')).toThrow(/No recipe/);
		synthesize(lab, 'h2');
		expect(lab).toEqual(before);
	});

	it('checks compound stock', () => {
		const lab: LabState = { ...emptyLab, atoms: atoms({ O: 5 }), known: ['tyrosine'] };
		expect(canMake(lab, recipeById('tyrosine'))).toBe(false);
		expect(canMake({ ...lab, stock: { phenylalanine: 1 } }, recipeById('tyrosine'))).toBe(true);
	});
});

describe('assertLab', () => {
	it('accepts a good lab', () => {
		expect(() => assertLab(emptyLab)).not.toThrow();
	});

	it.each([
		['negative atoms', { ...emptyLab, atoms: atoms({ C: -1 }) }, /atoms\.C/],
		['missing atoms', { ...emptyLab, atoms: undefined }, /atoms/],
		['unknown compound', { ...emptyLab, stock: { gold: 1 } }, /No recipe/],
		['zero count', { ...emptyLab, made: { h2: 0 } }, /made\.h2/],
		['unknown recipe', { ...emptyLab, known: ['gold'] }, /No recipe/],
		['not an object', null, /object/]
	])('rejects %s', (_name, lab, message) => {
		expect(() => assertLab(lab as unknown as LabState)).toThrow(message);
	});
});
