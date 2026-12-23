// Procedural pixel art: draws a creature on a 32×32 grid from its data
// (art-plan.md Phase 0: art never blocks play). Pure: no DOM, so it runs in
// tests, in prerendering and in the browser alike, and always gives the same
// picture for the same creature.

import type { Creature, Palette, SpriteForm } from '../creatures/creatures.ts';

export const SPRITE_SIZE = 32;

/** What each cell holds. The palette turns these into colours. */
export const Px = {
	empty: 0,
	outline: 1,
	shade: 2,
	body: 3,
	light: 4,
	accent: 5,
	accent2: 6,
	eye: 7,
	eyeHighlight: 8
} as const;
export type Px = (typeof Px)[keyof typeof Px];

export interface Sprite {
	readonly size: number;
	/** Row-major, `size * size` cells. */
	readonly cells: Uint8Array;
	/** Colour for each Px value; index 0 (empty) is transparent. */
	readonly colours: readonly (string | null)[];
}

const EYE_HIGHLIGHT = '#f6f8ff';

class Grid {
	readonly cells = new Uint8Array(SPRITE_SIZE * SPRITE_SIZE);

	inside(x: number, y: number): boolean {
		return x >= 0 && y >= 0 && x < SPRITE_SIZE && y < SPRITE_SIZE;
	}
	get(x: number, y: number): number {
		return this.inside(x, y) ? this.cells[y * SPRITE_SIZE + x]! : Px.empty;
	}
	set(x: number, y: number, v: Px): void {
		if (this.inside(x, y)) this.cells[y * SPRITE_SIZE + x] = v;
	}
	/** Fill every cell whose centre passes the test. */
	fill(test: (cx: number, cy: number) => boolean, v: Px): void {
		for (let y = 0; y < SPRITE_SIZE; y++) {
			for (let x = 0; x < SPRITE_SIZE; x++) {
				if (test(x + 0.5, y + 0.5)) this.set(x, y, v);
			}
		}
	}
	/** Recolour cells that currently hold `from` and pass the test. */
	recolour(from: Px, test: (cx: number, cy: number) => boolean, to: Px): void {
		for (let y = 0; y < SPRITE_SIZE; y++) {
			for (let x = 0; x < SPRITE_SIZE; x++) {
				if (this.get(x, y) === from && test(x + 0.5, y + 0.5)) this.set(x, y, to);
			}
		}
	}
	/** A 1px line (Bresenham). */
	line(x0: number, y0: number, x1: number, y1: number, v: Px): void {
		let x = Math.round(x0);
		let y = Math.round(y0);
		const xe = Math.round(x1);
		const ye = Math.round(y1);
		const dx = Math.abs(xe - x);
		const dy = -Math.abs(ye - y);
		const sx = x < xe ? 1 : -1;
		const sy = y < ye ? 1 : -1;
		let err = dx + dy;
		for (;;) {
			this.set(x, y, v);
			if (x === xe && y === ye) return;
			const e2 = 2 * err;
			if (e2 >= dy) {
				err += dy;
				x += sx;
			}
			if (e2 <= dx) {
				err += dx;
				y += sy;
			}
		}
	}
	disc(cx: number, cy: number, r: number, v: Px): void {
		this.fill((x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, v);
	}
}

// ── Geometry helpers ──────────────────────────────────────────────

const inCircle = (cx: number, cy: number, r: number) => (x: number, y: number) =>
	(x - cx) ** 2 + (y - cy) ** 2 <= r * r;

/** Even-odd point-in-polygon test. */
function inPolygon(points: readonly (readonly [number, number])[]) {
	return (x: number, y: number): boolean => {
		let inside = false;
		for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
			const [xi, yi] = points[i]!;
			const [xj, yj] = points[j]!;
			if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
		}
		return inside;
	};
}

function regularPolygon(cx: number, cy: number, r: number, sides: number, rotation = 0) {
	return Array.from({ length: sides }, (_, i) => {
		const a = rotation + (i * 2 * Math.PI) / sides;
		return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
	});
}

// ── Shared passes ─────────────────────────────────────────────────

/** Light from the top left: rim-light that edge, shade the bottom-right edge. */
function shadeBody(g: Grid, depth = 2): void {
	const snapshot = g.cells.slice();
	const at = (x: number, y: number) =>
		x < 0 || y < 0 || x >= SPRITE_SIZE || y >= SPRITE_SIZE
			? Px.empty
			: snapshot[y * SPRITE_SIZE + x]!;
	for (let y = 0; y < SPRITE_SIZE; y++) {
		for (let x = 0; x < SPRITE_SIZE; x++) {
			if (at(x, y) !== Px.body) continue;
			let toShade = false;
			for (let d = 1; d <= depth; d++) if (at(x + d, y + d) === Px.empty) toShade = true;
			if (toShade) {
				g.set(x, y, Px.shade);
			} else if (at(x - 1, y - 1) === Px.empty || at(x, y - 1) === Px.empty) {
				g.set(x, y, Px.light);
			}
		}
	}
}

/** A 1px outline around everything drawn so far. */
function outline(g: Grid): void {
	const snapshot = g.cells.slice();
	const filled = (x: number, y: number) =>
		x >= 0 && y >= 0 && x < SPRITE_SIZE && y < SPRITE_SIZE && snapshot[y * SPRITE_SIZE + x] !== 0;
	for (let y = 0; y < SPRITE_SIZE; y++) {
		for (let x = 0; x < SPRITE_SIZE; x++) {
			if (snapshot[y * SPRITE_SIZE + x] !== Px.empty) continue;
			if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
				g.set(x, y, Px.outline);
			}
		}
	}
}

/** Two dot eyes: 2×2 dark with a 1px highlight, `gap` cells apart. */
function eyes(g: Grid, x: number, y: number, gap = 5): void {
	for (const ex of [x, x + gap]) {
		g.set(ex, y, Px.eye);
		g.set(ex + 1, y, Px.eye);
		g.set(ex, y + 1, Px.eye);
		g.set(ex + 1, y + 1, Px.eye);
		g.set(ex, y, Px.eyeHighlight);
	}
}

/** A small four-point sparkle. */
function sparkle(g: Grid, x: number, y: number, v: Px = Px.accent): void {
	g.set(x, y, v);
	g.set(x - 1, y, v);
	g.set(x + 1, y, v);
	g.set(x, y - 1, v);
	g.set(x, y + 1, v);
}

// ── The forms ─────────────────────────────────────────────────────

type Form = (g: Grid) => void;

const FORMS: Record<SpriteForm, Form> = {
	/** Graphyte: a pointy-top hexagonal flake with graphite layers. */
	flake(g) {
		const cx = 16;
		const cy = 17;
		const r = 12;
		g.fill((x, y) => {
			const dx = Math.abs(x - cx);
			const dy = Math.abs(y - cy);
			return dx <= (r * Math.sqrt(3)) / 2 && dy + dx / Math.sqrt(3) <= r;
		}, Px.body);
		shadeBody(g);
		// Layers of graphite sheet: slightly offset light streaks.
		for (const [y, x0, x1] of [
			[11, 11, 19],
			[22, 12, 21],
			[25, 14, 19]
		] as const) {
			for (let x = x0; x <= x1; x++) if (g.get(x, y) === Px.body) g.set(x, y, Px.accent);
		}
		outline(g);
		eyes(g, 12, 16, 6);
	},

	/** Diamond Sprite: a cut gem, light facets left, shaded right, with sparkles. */
	crystal(g) {
		const gem = inPolygon([
			[10, 7],
			[22, 7],
			[27, 13],
			[16, 28],
			[5, 13]
		]);
		g.fill(gem, Px.body);
		// Facets: crown table and the pavilion's two halves.
		g.recolour(Px.body, (x, y) => y < 13 && x > 11 && x < 21, Px.light);
		g.recolour(Px.body, (x, y) => y >= 13 && x > 16 + (y - 13) * 0.15, Px.shade);
		g.line(5, 13, 27, 13, Px.accent);
		g.line(11, 7, 8, 13, Px.light);
		g.line(21, 7, 24, 13, Px.shade);
		g.line(11, 13, 16, 27, Px.light);
		outline(g);
		eyes(g, 12, 16, 6);
		sparkle(g, 4, 5, Px.accent);
		sparkle(g, 28, 22, Px.accent2);
		g.set(26, 4, Px.accent2);
		g.set(6, 24, Px.accent);
	},

	/** Nanotube Serpent: a coiled tube of hexagon mesh, head and open mouth at the front. */
	tube(g) {
		// The body: discs along an S-curve, tail (thin) to head (thick).
		const steps = 60;
		for (let i = 0; i <= steps; i++) {
			const t = i / steps;
			const x = 6 + t * 18;
			const y = 17 + 7 * Math.sin(t * Math.PI * 2.2 + 0.4);
			g.disc(x, y, 1.6 + t * 2.2, Px.body);
		}
		// Head.
		g.disc(25, 10.5, 4.6, Px.body);
		shadeBody(g, 1);
		// Hexagon mesh: a regular scatter of shade cells across the body.
		g.recolour(
			Px.body,
			(x, y) => (Math.floor(x) + 2 * Math.floor(y)) % 5 === 0 && !inCircle(25, 10.5, 4.8)(x, y),
			Px.shade
		);
		outline(g);
		// The open end of the tube: a dark ring for a mouth.
		g.set(28, 12, Px.outline);
		g.set(29, 12, Px.outline);
		g.set(28, 13, Px.outline);
		g.set(29, 11, Px.accent);
		eyes(g, 22, 8, 4);
	},

	/** Tritium Ghost: a glowing ghost with a three-dot nucleus (one proton, two neutrons). */
	ghost(g) {
		const cx = 16;
		g.fill(
			(x, y) =>
				inCircle(cx, 13, 9.5)(x, y) ||
				(y >= 13 && y <= 25 && Math.abs(x - cx) <= 9.5) ||
				// A wavy hem: three rounded tails.
				[9.2, 16, 22.8].some((tx) => inCircle(tx, 25.5, 2.6)(x, y)),
			Px.body
		);
		// Carve the gaps between the tails.
		g.fill((x, y) => y > 25 && [12.6, 19.4].some((tx) => inCircle(tx, 28.5, 2.2)(x, y)), Px.empty);
		shadeBody(g, 1);
		g.recolour(Px.body, inCircle(cx - 4, 9, 3), Px.light);
		// Fading edges: a dithered glow just outside the body.
		const snapshot = g.cells.slice();
		g.fill((x, y) => {
			const ix = Math.floor(x);
			const iy = Math.floor(y);
			if (snapshot[iy * SPRITE_SIZE + ix] !== Px.empty || (ix + iy) % 2 !== 0) return false;
			const near = (dx: number, dy: number) =>
				snapshot[(iy + dy) * SPRITE_SIZE + ix + dx] !== Px.empty;
			return (
				iy > 0 &&
				iy < SPRITE_SIZE - 1 &&
				ix > 0 &&
				ix < SPRITE_SIZE - 1 &&
				(near(1, 0) || near(-1, 0) || near(0, 1) || near(0, -1))
			);
		}, Px.shade);
		outline(g);
		// The nucleus: one proton, two neutrons.
		// A tight triangle of three 2×2 blocks: the proton on top.
		const block = (x: number, y: number, v: Px) => {
			for (const [dx, dy] of [
				[0, 0],
				[1, 0],
				[0, 1],
				[1, 1]
			] as const)
				g.set(x + dx, y + dy, v);
		};
		block(cx - 1, 19, Px.accent);
		block(cx - 2, 21, Px.accent2);
		block(cx, 21, Px.accent2);
		eyes(g, 12, 12, 6);
	},

	/** Rust Beetle: a round flaky shell, small head, six legs, iron showing through. */
	beetle(g) {
		const cx = 16;
		// Legs and antennae first, so the shell sits over them.
		for (const y of [15, 19, 23]) {
			g.line(cx - 8, y, cx - 13, y + 2, Px.outline);
			g.line(cx + 8, y, cx + 13, y + 2, Px.outline);
		}
		g.line(cx - 2, 6, cx - 5, 2, Px.outline);
		g.line(cx + 2, 6, cx + 5, 2, Px.outline);
		g.fill((x, y) => ((x - cx) / 10) ** 2 + ((y - 19) / 9) ** 2 <= 1, Px.body);
		g.fill(inCircle(cx, 8.5, 3.8), Px.body);
		shadeBody(g, 2);
		// The split between the wing cases.
		g.line(cx, 11, cx, 27, Px.shade);
		// Flakes of rust, and specks of iron underneath.
		for (const [x, y] of [
			[11, 15],
			[20, 14],
			[12, 22],
			[21, 21],
			[18, 25]
		] as const) {
			g.set(x, y, Px.accent);
			g.set(x + 1, y, Px.accent);
		}
		for (const [x, y] of [
			[13, 18],
			[19, 18],
			[15, 24],
			[22, 17]
		] as const)
			g.set(x, y, Px.accent2);
		outline(g);
		g.set(cx - 2, 8, Px.eye);
		g.set(cx + 2, 8, Px.eye);
	},

	/** Swamp Bubble: a lumpy methane bubble rising out of a mud patch, half asleep. */
	swamp(g) {
		const cx = 16;
		// The mud it rises from.
		g.fill((x, y) => ((x - cx) / 13) ** 2 + ((y - 27.5) / 3) ** 2 <= 1, Px.accent2);
		// A lumpy body: one big bubble with smaller ones fused on.
		g.fill(
			(x, y) =>
				inCircle(cx, 15, 9)(x, y) || inCircle(9, 20, 4.5)(x, y) || inCircle(23, 19, 4)(x, y),
			Px.body
		);
		shadeBody(g, 1);
		g.recolour(Px.body, inCircle(cx - 4, 10, 2.4), Px.light);
		outline(g);
		// Little bubbles escaping upward.
		g.disc(26, 6, 1.3, Px.light);
		g.set(29, 3, Px.light);
		g.set(6, 6, Px.light);
		// Sleepy eyes: flat lids.
		for (const ex of [12, 18]) {
			g.set(ex, 15, Px.eye);
			g.set(ex + 1, 15, Px.eye);
		}
		g.set(15, 19, Px.eye);
		g.set(16, 19, Px.eye);
	},

	/** Dewdrop: a clear water droplet with two tiny hydrogen arms. */
	drop(g) {
		const cx = 16;
		g.fill(
			(x, y) =>
				inCircle(cx, 20, 8.5)(x, y) ||
				(y >= 5 && y < 20 && Math.abs(x - cx) <= ((y - 4) / 16) * 8.6),
			Px.body
		);
		shadeBody(g, 2);
		g.recolour(
			Px.body,
			(x, y) => inCircle(cx, 20, 7.5)(x, y) && !inCircle(cx + 1.3, 21.3, 7)(x, y),
			Px.light
		);
		g.disc(cx - 4, 16, 1.1, Px.accent);
		// The two hydrogens: little round hands.
		g.line(8, 21, 5, 18, Px.outline);
		g.line(24, 21, 27, 18, Px.outline);
		outline(g);
		g.disc(4.5, 17.5, 1.6, Px.accent2);
		g.disc(27.5, 17.5, 1.6, Px.accent2);
		eyes(g, 12, 20, 6);
	},

	/** Whiff: a pale ammonia cloud, three hydrogen wisps, a pinched nose. */
	cloud(g) {
		g.fill(
			(x, y) =>
				inCircle(10, 18, 6)(x, y) ||
				inCircle(17, 14, 7.5)(x, y) ||
				inCircle(23, 18, 5.5)(x, y) ||
				(y >= 18 && y <= 23.5 && x >= 6 && x <= 27),
			Px.body
		);
		shadeBody(g, 1);
		g.recolour(Px.body, inCircle(14, 10, 2.8), Px.light);
		outline(g);
		// Three wisps trailing below: the hydrogens.
		for (const wx of [10, 16, 22]) {
			g.set(wx, 26, Px.accent);
			g.set(wx + 1, 27, Px.accent);
			g.set(wx, 28, Px.accent);
		}
		eyes(g, 12, 15, 7);
		// Pinched nose.
		g.set(15, 19, Px.shade);
		g.set(17, 19, Px.shade);
		g.set(16, 20, Px.shade);
	},

	/** Giggle Gas: a lilac puff with a huge grin and swirls of laughter. */
	grin(g) {
		const cx = 16;
		g.fill((x, y) => ((x - cx) / 11) ** 2 + ((y - 16) / 9.5) ** 2 <= 1, Px.body);
		shadeBody(g, 2);
		g.recolour(Px.body, inCircle(cx - 5, 10, 2.5), Px.light);
		outline(g);
		// The grin: a wide curved mouth with teeth.
		g.fill((x, y) => y >= 18 && ((x - cx) / 6.5) ** 2 + ((y - 18) / 4.2) ** 2 <= 1, Px.eye);
		g.line(11, 18, 21, 18, Px.accent);
		// Laughing eyes: little arcs.
		for (const ex of [11, 19]) {
			g.set(ex, 14, Px.eye);
			g.set(ex + 1, 13, Px.eye);
			g.set(ex + 2, 14, Px.eye);
		}
		// Swirls of laughter.
		sparkle(g, 3, 6, Px.accent2);
		sparkle(g, 28, 4, Px.accent2);
		g.set(29, 27, Px.accent2);
	},

	/** Fizzwick: a foamy blob of peroxide, bubbling and hissing at the edges. */
	foam(g) {
		const cx = 16;
		g.fill(
			(x, y) =>
				inCircle(cx, 18, 9)(x, y) ||
				[
					[8, 12, 3.4],
					[14, 8.5, 3.6],
					[21, 9.5, 3.4],
					[25, 15, 3]
				].some(([bx, by, r]) => inCircle(bx!, by!, r!)(x, y)),
			Px.body
		);
		shadeBody(g, 1);
		// Bubbles inside the foam.
		for (const [x, y] of [
			[10, 21],
			[21, 22],
			[17, 25],
			[23, 18]
		] as const) {
			g.set(x, y, Px.light);
			g.set(x + 1, y, Px.shade);
		}
		outline(g);
		// Escaping fizz.
		for (const [x, y] of [
			[5, 6],
			[27, 5],
			[29, 10],
			[3, 17]
		] as const)
			g.set(x, y, Px.accent);
		sparkle(g, 18, 3, Px.accent);
		eyes(g, 12, 16, 6);
	},

	/** Ozone Wisp: three blue oxygen orbs in a bent triangle, bonded, drifting high. */
	ozone(g) {
		const orbs = [
			[16, 9.5, 5.4],
			[8, 21, 5.2],
			[24, 21, 5.2]
		] as const;
		// Bonds first, then the orbs over them.
		g.line(14, 11, 9, 19, Px.body);
		g.line(15, 11, 10, 19, Px.body);
		g.line(18, 11, 23, 19, Px.body);
		g.line(17, 11, 22, 19, Px.body);
		for (const [x, y, r] of orbs) g.fill(inCircle(x, y, r), Px.body);
		shadeBody(g, 1);
		for (const [x, y] of orbs) g.disc(x - 2, y - 2, 1, Px.light);
		outline(g);
		eyes(g, 13, 9, 4);
		sparkle(g, 28, 5, Px.accent);
		g.set(4, 6, Px.accent);
		g.set(16, 28, Px.accent2);
	},

	/** Sapling Spirit: a sunlit leaf creature breathing out little oxygen bubbles. */
	leaf(g) {
		const cx = 15;
		// The stem.
		g.line(cx, 24, cx - 1, 30, Px.accent2);
		g.line(cx + 1, 24, cx, 30, Px.accent2);
		// A pointed leaf: two arcs meeting at the tip and the base.
		g.fill((x, y) => inCircle(cx + 6, 15.5, 12)(x, y) && inCircle(cx - 6, 15.5, 12)(x, y), Px.body);
		shadeBody(g, 2);
		// The midrib and veins.
		g.line(cx, 5, cx, 24, Px.light);
		for (const y of [10, 15, 20]) {
			g.line(cx - 1, y + 1, cx - 4, y - 1, Px.light);
			g.line(cx + 1, y + 1, cx + 4, y - 1, Px.light);
		}
		outline(g);
		eyes(g, 11, 13, 7);
		// Sunlight and the oxygen it breathes out.
		sparkle(g, 4, 4, Px.accent);
		g.disc(26, 10, 1.6, Px.accent);
		g.disc(28, 5, 1.1, Px.accent);
		g.set(25, 15, Px.accent);
	},

	/** Protonpuff: a soft dithered puffball with the proton glowing at its centre. */
	puff(g) {
		const cx = 16;
		const cy = 17;
		g.fill(inCircle(cx, cy, 10), Px.body);
		// Fuzzy edge: a checkerboard of cells just past the circle.
		g.fill(
			(x, y) =>
				!inCircle(cx, cy, 10)(x, y) &&
				inCircle(cx, cy, 11.6)(x, y) &&
				(Math.floor(x) + Math.floor(y)) % 2 === 0,
			Px.body
		);
		shadeBody(g, 1);
		// Soft glow high on the left, clear of the eyes.
		g.recolour(Px.body, inCircle(cx - 5, cy - 6, 2.6), Px.light);
		outline(g);
		// The proton: a glowing dot below the eyes.
		g.disc(cx, cy + 4, 1.6, Px.accent);
		g.set(15, 20, Px.light);
		eyes(g, 11, 14, 8);
	},

	/** Bolt Mite: a lightning-bolt body with sparks around it. */
	zigzag(g) {
		g.fill(
			inPolygon([
				[19, 2],
				[7, 17],
				[14, 17],
				[10, 30],
				[25, 13],
				[17, 13],
				[23, 2]
			]),
			Px.body
		);
		shadeBody(g, 1);
		outline(g);
		eyes(g, 13, 14, 4);
		sparkle(g, 5, 7);
		sparkle(g, 27, 23);
		g.set(27, 5, Px.accent);
		g.set(4, 26, Px.accent);
	},

	/** Bubbleling: a clear bubble with a bright surface highlight and two little bubbles. */
	bubble(g) {
		const cx = 15;
		const cy = 17;
		g.fill(inCircle(cx, cy, 11), Px.body);
		// Surface tension: a darker inner rim, a clear middle.
		g.recolour(Px.body, (x, y) => !inCircle(cx, cy, 9.5)(x, y), Px.shade);
		// Highlight arc and specular glint, top left.
		g.recolour(
			Px.body,
			(x, y) => inCircle(cx, cy, 8.5)(x, y) && !inCircle(cx + 1.5, cy + 1.5, 8)(x, y),
			Px.light
		);
		g.disc(cx - 5, cy - 5, 1.2, Px.accent);
		g.fill(inCircle(27.5, 7.5, 2), Px.body);
		g.fill(inCircle(25, 2.8, 1.1), Px.body);
		outline(g);
		g.set(27, 7, Px.light);
		eyes(g, 11, 17, 6);
	},

	/** The Buckyball: a football of C₆₀ — black pentagons joined by seams. */
	buckyball(g) {
		const cx = 16;
		const cy = 16;
		const sphere = inCircle(cx, cy, 12.5);
		g.fill(sphere, Px.body);
		shadeBody(g, 2);
		// Seams first, then the pentagons over them.
		const centre = regularPolygon(cx, cy, 3.4, 5, -Math.PI / 2);
		const rim = centre.map((_, i) => {
			const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
			return [cx + 9.6 * Math.cos(a), cy + 9.6 * Math.sin(a), a] as const;
		});
		for (let i = 0; i < 5; i++) {
			const [vx, vy] = centre[i]!;
			const [rx, ry] = rim[i]!;
			const [nx, ny] = rim[(i + 1) % 5]!;
			g.line(vx, vy, rx, ry, Px.shade);
			// Hexagon edges between neighbouring rim pentagons.
			g.line(
				(vx + rx) / 2,
				(vy + ry) / 2,
				(rx + nx) / 2 + (cx - (rx + nx) / 2) * 0.15,
				(ry + ny) / 2 + (cy - (ry + ny) / 2) * 0.15,
				Px.shade
			);
		}
		g.fill(inPolygon(centre), Px.outline);
		for (const [rx, ry, a] of rim) {
			const pentagon = inPolygon(regularPolygon(rx, ry, 2.4, 5, a));
			g.fill((x, y) => pentagon(x, y) && sphere(x, y), Px.outline);
		}
		outline(g);
		// A soft golden glow: a few cells around the sphere.
		for (const [x, y] of [
			[2, 9],
			[29, 12],
			[5, 27],
			[26, 28],
			[16, 1]
		] as const)
			g.set(x, y, Px.accent);
	},

	/** Star Forger: a bright core, a halo and rays, one long flare. */
	star(g) {
		const cx = 16;
		const cy = 16;
		for (let i = 0; i < 8; i++) {
			const a = (i * Math.PI) / 4;
			const len = i % 2 === 0 ? 14 : 11;
			g.line(cx, cy, cx + len * Math.cos(a), cy + len * Math.sin(a), Px.accent2);
		}
		g.fill(inCircle(cx, cy, 9), Px.shade);
		g.fill(inCircle(cx, cy, 7.5), Px.body);
		g.recolour(Px.body, inCircle(cx - 2, cy - 2, 4.5), Px.light);
		g.disc(cx - 3, cy - 3, 1.3, Px.accent);
		// A flare licking off the top right.
		g.fill(inCircle(24.5, 8.5, 2.2), Px.body);
		outline(g);
		eyes(g, 12, 16, 6);
	},

	/** Combustor: layered flame tongues over a smoke trail. */
	flame(g) {
		// Smoke trail first, so the flame draws over it.
		for (const [x, y, r] of [
			[24, 6, 2.2],
			[27, 2.5, 1.6]
		] as const)
			g.fill(inCircle(x, y, r), Px.accent2);
		const flame = (scale: number) => {
			const tongues: readonly (readonly [number, number])[] = [
				[16, 2],
				[19, 9],
				[22, 6],
				[23, 13],
				[25, 18],
				[24, 25],
				[16, 30],
				[8, 25],
				[7, 18],
				[9, 13],
				[10, 7],
				[13, 11]
			];
			const cy = 21;
			return inPolygon(tongues.map(([x, y]) => [16 + (x - 16) * scale, cy + (y - cy) * scale]));
		};
		g.fill(flame(1), Px.body);
		shadeBody(g, 1);
		// Hotter towards the middle: inner tongue, then a white-hot core.
		g.recolour(Px.body, flame(0.62), Px.light);
		g.recolour(Px.light, flame(0.32), Px.accent);
		outline(g);
		eyes(g, 12, 20, 6);
	},

	/** Dopa Prime: dopamine's skeleton — benzene ring, two OH groups, the CH₂CH₂NH₂ tail. */
	molecule(g) {
		// A faint mandala glow behind the molecule.
		g.fill(
			(x, y) =>
				inCircle(15.5, 16, 15)(x, y) &&
				!inCircle(15.5, 16, 13.5)(x, y) &&
				(Math.floor(x) + Math.floor(y)) % 2 === 0,
			Px.shade
		);
		const ring = regularPolygon(12, 18, 6, 6, 0); // flat sides top and bottom
		type Point = readonly [number, number];
		// A hexagon always has exactly six corners.
		const [v0, v1, v2, v3, v4, v5] = ring as unknown as readonly [
			Point,
			Point,
			Point,
			Point,
			Point,
			Point
		];
		const bond = (a: readonly [number, number], b: readonly [number, number]) =>
			g.line(a[0], a[1], b[0], b[1], Px.body);
		for (let i = 0; i < 6; i++) bond(ring[i]!, ring[(i + 1) % 6]!);
		// Aromatic ring: an inner circle of light.
		g.fill((x, y) => inCircle(12, 18, 3.2)(x, y) && !inCircle(12, 18, 2.2)(x, y), Px.light);
		// Two hydroxyls (the catechol), and the ethylamine tail.
		const o1: [number, number] = [v4[0] - 2, v4[1] - 5];
		const o2: [number, number] = [v3[0] - 5, v3[1]];
		const c1: [number, number] = [v0[0] + 4, v0[1] - 3];
		const c2: [number, number] = [c1[0] + 4, c1[1] + 3];
		const n: [number, number] = [c2[0] + 3.5, c2[1] - 3];
		bond(v4, o1);
		bond(v3, o2);
		bond(v0, c1);
		bond(c1, c2);
		bond(c2, n);
		for (const v of [v0, v1, v2, v3, v4, v5, c1, c2]) g.disc(v[0], v[1], 1.2, Px.light);
		g.disc(o1[0], o1[1], 1.8, Px.accent);
		g.disc(o2[0], o2[1], 1.8, Px.accent);
		g.disc(n[0], n[1], 1.8, Px.accent2);
		outline(g);
	},

	/** The Receptor: a horseshoe protein with a small dopamine ring bound in its pocket. */
	receptor(g) {
		const cx = 16;
		const cy = 17;
		g.fill((x, y) => {
			const d2 = (x - cx) ** 2 + (y - cy) ** 2;
			const open = y < cy - 2 && Math.abs(x - cx) < 5.5;
			return d2 <= 13 ** 2 && d2 >= 6.5 ** 2 && !open;
		}, Px.body);
		shadeBody(g, 2);
		// Helix stripes across the protein.
		for (let i = 0; i < 7; i++) {
			const a = Math.PI * 0.15 + (i * Math.PI * 1.7) / 6 + Math.PI / 2;
			g.line(
				cx + 7.5 * Math.cos(a),
				cy + 7.5 * Math.sin(a),
				cx + 12 * Math.cos(a),
				cy + 12 * Math.sin(a),
				Px.shade
			);
		}
		// The bound ligand: a small ring, glowing.
		g.fill(inPolygon(regularPolygon(cx, cy, 3.6, 6, 0)), Px.accent2);
		g.fill(inPolygon(regularPolygon(cx, cy, 1.8, 6, 0)), Px.accent);
		outline(g);
		sparkle(g, cx, cy - 8, Px.accent);
		g.set(cx - 4, cy - 6, Px.accent);
		g.set(cx + 4, cy - 6, Px.accent);
	}
};

function coloursFor(p: Palette): (string | null)[] {
	return [
		null,
		p.outline,
		p.shade,
		p.body,
		p.light,
		p.accent,
		p.accent2 ?? p.accent,
		p.eye,
		EYE_HIGHLIGHT
	];
}

/** Draw a creature. `shiny` swaps in its Shiny-edition palette. */
export function drawCreature(creature: Creature, options: { shiny?: boolean } = {}): Sprite {
	const g = new Grid();
	FORMS[creature.form](g);
	return {
		size: SPRITE_SIZE,
		cells: g.cells,
		colours: coloursFor(options.shiny ? creature.shiny : creature.palette)
	};
}

/**
 * Horizontal runs of one colour, for drawing with few SVG rects instead of
 * one per cell.
 */
export function spriteRuns(sprite: Sprite): { x: number; y: number; w: number; colour: string }[] {
	const runs: { x: number; y: number; w: number; colour: string }[] = [];
	for (let y = 0; y < sprite.size; y++) {
		let x = 0;
		while (x < sprite.size) {
			const v = sprite.cells[y * sprite.size + x]!;
			let end = x + 1;
			while (end < sprite.size && sprite.cells[y * sprite.size + end] === v) end++;
			const colour = sprite.colours[v];
			if (colour) runs.push({ x, y, w: end - x, colour });
			x = end;
		}
	}
	return runs;
}
