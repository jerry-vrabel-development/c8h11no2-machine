import { describe, expect, it } from 'vitest';
import { CREATURES } from '../creatures/creatures.ts';
import { Px, SPRITE_SIZE, drawCreature, spriteRuns } from './sprite.ts';

const key = (cells: Uint8Array) => Array.from(cells).join('');

describe('drawCreature', () => {
	it('draws every creature on the 32×32 grid, with an outline, inside the edges', () => {
		for (const c of CREATURES) {
			const { cells, size } = drawCreature(c);
			expect(size).toBe(SPRITE_SIZE);
			expect(cells.length).toBe(SPRITE_SIZE * SPRITE_SIZE);
			const used = cells.filter((v) => v !== Px.empty).length;
			// Big enough to read, small enough to leave some air.
			expect(used, c.id).toBeGreaterThan(SPRITE_SIZE * SPRITE_SIZE * 0.2);
			expect(used, c.id).toBeLessThan(SPRITE_SIZE * SPRITE_SIZE * 0.8);
			expect(cells.includes(Px.outline), c.id).toBe(true);
		}
	});

	it('gives the same picture every time', () => {
		for (const c of CREATURES) expect(key(drawCreature(c).cells)).toBe(key(drawCreature(c).cells));
	});

	it('gives every creature a distinct picture (#17)', () => {
		const pictures = new Set(CREATURES.map((c) => key(drawCreature(c).cells)));
		expect(pictures.size).toBe(CREATURES.length);
	});

	it('keeps within 12 colours, per visual-style.md', () => {
		for (const c of CREATURES) {
			const sprite = drawCreature(c);
			const colours = new Set(
				Array.from(sprite.cells, (v) => sprite.colours[v]).filter((col) => col !== null)
			);
			expect(colours.size, c.id).toBeLessThanOrEqual(12);
		}
	});

	it('makes Shiny a palette swap: same shape, different colours', () => {
		for (const c of CREATURES) {
			const normal = drawCreature(c);
			const shiny = drawCreature(c, { shiny: true });
			expect(key(shiny.cells), c.id).toBe(key(normal.cells));
			expect(shiny.colours, c.id).not.toEqual(normal.colours);
		}
	});
});

describe('spriteRuns', () => {
	it('rebuilds exactly the drawn cells, with fewer shapes than cells', () => {
		for (const c of CREATURES) {
			const sprite = drawCreature(c);
			const rebuilt = Array.from({ length: SPRITE_SIZE * SPRITE_SIZE }, (): string | null => null);
			const runs = spriteRuns(sprite);
			for (const { x, y, w, colour } of runs) {
				for (let i = 0; i < w; i++) rebuilt[y * SPRITE_SIZE + x + i] = colour;
			}
			const expected = Array.from(sprite.cells, (v) => sprite.colours[v] ?? null);
			expect(rebuilt, c.id).toEqual(expected);
			expect(runs.length, c.id).toBeLessThan(sprite.cells.filter((v) => v !== 0).length);
		}
	});
});
