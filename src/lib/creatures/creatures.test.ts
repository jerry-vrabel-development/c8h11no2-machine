import { describe, expect, it } from 'vitest';
import { TIER_WEIGHTS } from '../engine/engine.ts';
import { CREATURES, creatureById } from './creatures.ts';

const HEX = /^#[0-9a-f]{6}$/;
const PREFIX: Record<string, string> = { carbon: 'C', hydrogen: 'H', nitrogen: 'N', oxygen: 'O' };

describe('creature data', () => {
	it('has unique ids', () => {
		const ids = CREATURES.map((c) => c.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('follows the card-bible id format', () => {
		for (const c of CREATURES) {
			if (c.tier === 'mythic') expect(c.id).toMatch(/^M-\d{2}$/);
			else if (c.tier === 'legendary') expect(c.id).toMatch(/^L-\d{2}$/);
			else expect(c.id, c.name).toMatch(new RegExp(`^${PREFIX[c.family]}-\\d{2}$`));
		}
	});

	it('keeps Dopamine and Mythic together, as the engine does', () => {
		for (const c of CREATURES) expect(c.family === 'dopamine', c.id).toBe(c.tier === 'mythic');
	});

	it('only uses tiers the engine can roll', () => {
		const tiers = new Set<string>(TIER_WEIGHTS.map((t) => t.name));
		for (const c of CREATURES) expect(tiers.has(c.tier), c.id).toBe(true);
	});

	it('covers #17: 10+ creatures across C, H, N, O and at least one Mythic', () => {
		expect(CREATURES.length).toBeGreaterThanOrEqual(10);
		const families = new Set(CREATURES.map((c) => c.family));
		for (const f of ['carbon', 'hydrogen', 'nitrogen', 'oxygen', 'dopamine']) {
			expect(families.has(f as never), f).toBe(true);
		}
	});

	it('gives every finished entry a name and flavor text', () => {
		for (const c of CREATURES) {
			expect(c.name.trim(), c.id).not.toBe('');
			if (!c.placeholder) expect(c.flavor, c.id).toBeTruthy();
		}
	});

	it('uses valid colours in both palettes', () => {
		for (const c of CREATURES) {
			for (const palette of [c.palette, c.shiny]) {
				for (const colour of Object.values(palette)) expect(colour, c.id).toMatch(HEX);
			}
			expect(c.shiny, `${c.id} shiny should differ`).not.toEqual(c.palette);
		}
	});

	it('points hand-made art at a PNG file name, if there is any', () => {
		const badNames = CREATURES.filter((c) => c.art !== null && !/^[a-z0-9-]+\.png$/.test(c.art));
		expect(badNames.map((c) => c.id)).toEqual([]);
	});

	it('finds creatures by id', () => {
		expect(creatureById('C-01').name).toBe('Graphyte');
		expect(() => creatureById('X-99')).toThrow(RangeError);
	});
});
