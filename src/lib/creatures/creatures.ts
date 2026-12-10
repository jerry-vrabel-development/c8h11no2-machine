// Every creature, as typed data. Source of truth for words: docs/card-bible.md
// (names, flavor and lore are copied from it, not invented here).
// Pure data: no DOM. The art is drawn from `form` and `palette` by
// src/lib/art/sprite.ts until an artist's (or Jerry's) image replaces it via `art`.

import type { Family, Tier } from '../engine/engine.ts';

/** Which procedural drawing to use. Each is a function in src/lib/art/forms.ts. */
export type SpriteForm =
	| 'flake'
	| 'crystal'
	| 'tube'
	| 'ghost'
	| 'beetle'
	| 'puff'
	| 'zigzag'
	| 'bubble'
	| 'buckyball'
	| 'star'
	| 'flame'
	| 'molecule'
	| 'receptor';

/** Small looping idle animation (visual-style.md: every creature has one). */
export type Idle =
	'sway' | 'bob' | 'spark' | 'ripple' | 'spin' | 'pulse' | 'flicker' | 'fade' | 'crawl';

/**
 * A creature's colours, darkest to lightest. Hand-picked per creature
 * (visual-style.md: 8–12 colours max, not auto-generated).
 */
export interface Palette {
	/** Outline and the darkest shadow. */
	readonly outline: string;
	readonly shade: string;
	readonly body: string;
	readonly light: string;
	/** Details: the proton, sparks, bonds, facets. */
	readonly accent: string;
	/** A second detail colour, where a form uses one. */
	readonly accent2?: string;
	/** Eyes; the highlight is always near-white. */
	readonly eye: string;
}

export interface Creature {
	/** `{family letter}-{number}`, or L-/M- for Legendaries and Mythics (card bible). */
	readonly id: string;
	readonly name: string;
	readonly family: Family;
	readonly tier: Tier;
	/** The card bible's visual description, for the artist brief. */
	readonly visual: string;
	readonly flavor: string | null;
	readonly lore: string | null;
	readonly form: SpriteForm;
	readonly idle: Idle;
	readonly palette: Palette;
	/** Shiny edition: the bible's alternate palette. */
	readonly shiny: Palette;
	/**
	 * Hand-made art in static/art/, e.g. 'c-01.png' (32×32 or a multiple, transparent
	 * background). Replaces the procedural sprite everywhere; null until there is one.
	 */
	readonly art: string | null;
	/** True while the bible entry itself is still a placeholder. */
	readonly placeholder: boolean;
}

export const CREATURES: readonly Creature[] = [
	{
		id: 'C-01',
		name: 'Graphyte',
		family: 'carbon',
		tier: 'common',
		visual:
			'A small, shy creature shaped like a hexagonal flake; graphite-gray with a soft pencil-like sheen. Two dot eyes.',
		flavor: 'Soft, layered, and surprisingly easy to smudge.',
		lore: "Graphite is one of carbon's stable allotropes — sheets of hexagons that slide past each other.",
		form: 'flake',
		idle: 'sway',
		palette: {
			outline: '#1b1c21',
			shade: '#43454d',
			body: '#6b6e78',
			light: '#9a9ea9',
			accent: '#c7cbd4',
			eye: '#111216'
		},
		// "deep blue-black like fresh graphite"
		shiny: {
			outline: '#070a14',
			shade: '#141b33',
			body: '#22305a',
			light: '#3b4f86',
			accent: '#7d93c9',
			eye: '#03050b'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'C-02',
		name: 'Diamond Sprite',
		family: 'carbon',
		tier: 'epic',
		visual: 'TBD — crystalline, refractive, 16×16 pixel art with prismatic sparkle',
		flavor: null,
		lore: null,
		form: 'crystal',
		idle: 'spark',
		palette: {
			outline: '#1e2a3a',
			shade: '#6f9ab8',
			body: '#b9e2f4',
			light: '#eefaff',
			accent: '#ffffff',
			accent2: '#f6a6e0',
			eye: '#16222f'
		},
		shiny: {
			outline: '#2c1a07',
			shade: '#b9822b',
			body: '#f3cf6f',
			light: '#fff3c4',
			accent: '#ffffff',
			accent2: '#9be7ff',
			eye: '#241405'
		},
		art: null,
		placeholder: true
	},
	{
		id: 'C-03',
		name: 'Nanotube Serpent',
		family: 'carbon',
		tier: 'rare',
		visual:
			'A long coiled snake made of hexagon mesh, graphite gray with silver highlights; its mouth is the open end of the tube.',
		flavor: "Roll a sheet of me up tight and I'm stronger than steel.",
		lore: 'Carbon nanotubes are graphene sheets rolled into cylinders, far stronger than steel for their weight.',
		form: 'tube',
		idle: 'sway',
		palette: {
			outline: '#17181d',
			shade: '#4b4e58',
			body: '#7f838f',
			light: '#b9bdc8',
			accent: '#e3e7ef',
			eye: '#0e0f12'
		},
		// No Shiny notes in the bible yet: carbon-fibre blue (a placeholder choice).
		shiny: {
			outline: '#081420',
			shade: '#1d3d5c',
			body: '#2f6b99',
			light: '#79b2dd',
			accent: '#d0ecff',
			eye: '#050b12'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'H-01',
		name: 'Protonpuff',
		family: 'hydrogen',
		tier: 'common',
		visual:
			'A tiny, semi-transparent puffball with a single dot center (the proton). Pale blue glow.',
		flavor: 'One proton, big personality.',
		lore: 'Hydrogen — the simplest atom, one proton, often one electron, and the most abundant in the universe.',
		form: 'puff',
		idle: 'bob',
		palette: {
			outline: '#2f6a86',
			shade: '#6fb7d6',
			body: '#a9def2',
			light: '#e2f7ff',
			accent: '#ff6b8a',
			eye: '#1a3d4f'
		},
		// "bright magenta (excited state)"
		shiny: {
			outline: '#7a1a5e',
			shade: '#d0459f',
			body: '#f287cf',
			light: '#ffd3f1',
			accent: '#fff36b',
			eye: '#4a0b37'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'H-02',
		name: 'Tritium Ghost',
		family: 'hydrogen',
		tier: 'rare',
		visual:
			'A pale green, faintly glowing ghost with a three-dot core (one proton, two neutrons); its edges fade in and out.',
		flavor: 'Here today. Half here in twelve years.',
		lore: "Tritium is hydrogen with two extra neutrons. It's radioactive, with a half-life of about 12.3 years, and powers glowing exit signs and watch dials.",
		form: 'ghost',
		idle: 'fade',
		palette: {
			outline: '#2c5a3a',
			shade: '#7cc99a',
			body: '#b8f0cc',
			light: '#e9fff1',
			accent: '#ff7a7a',
			accent2: '#8d96a8',
			eye: '#173a24'
		},
		// No Shiny notes in the bible yet: violet glow (a placeholder choice).
		shiny: {
			outline: '#3d2a66',
			shade: '#9b7fe0',
			body: '#cdb8ff',
			light: '#f1eaff',
			accent: '#ffd36a',
			accent2: '#8d96a8',
			eye: '#231640'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'N-01',
		name: 'Bolt Mite',
		family: 'nitrogen',
		tier: 'uncommon',
		visual: 'Small, jagged electric-yellow creature with a zigzag body. Crackles faintly.',
		flavor: 'Lightning fixes me in the soil. Then I make plants happy.',
		lore: 'Lightning storms fix atmospheric nitrogen into forms plants can absorb.',
		form: 'zigzag',
		idle: 'spark',
		palette: {
			outline: '#3d3204',
			shade: '#c2a312',
			body: '#f0dc3a',
			light: '#fff7a8',
			accent: '#ffffff',
			eye: '#2a2203'
		},
		// "violet plasma"
		shiny: {
			outline: '#2a0f4a',
			shade: '#6b34b8',
			body: '#a26cf0',
			light: '#dcc4ff',
			accent: '#ffffff',
			eye: '#1b0833'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'O-01',
		name: 'Bubbleling',
		family: 'oxygen',
		tier: 'common',
		visual: 'Spherical bubble creature, pale cyan, surface tension highlights.',
		flavor: "Pop me and I'm gone. But there's always more.",
		lore: "Oxygen makes up ~21% of Earth's atmosphere and most aquatic life depends on dissolved O₂.",
		form: 'bubble',
		idle: 'ripple',
		palette: {
			outline: '#2c7c8c',
			shade: '#7cc9d6',
			body: '#bdeef3',
			light: '#ffffff',
			accent: '#e9fdff',
			eye: '#173f47'
		},
		// "deep ocean blue"
		shiny: {
			outline: '#071f45',
			shade: '#13407f',
			body: '#2465b8',
			light: '#bfe0ff',
			accent: '#7fb6f2',
			eye: '#020c1d'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'O-02',
		name: 'Rust Beetle',
		family: 'oxygen',
		tier: 'rare',
		visual:
			'A small round beetle with a flaky orange-brown shell and specks of iron gray showing through.',
		flavor: 'Patient. Very patient. Eventually, everything is mine.',
		lore: 'Rust is iron oxide: oxygen and water slowly eating iron, given enough time.',
		form: 'beetle',
		idle: 'crawl',
		palette: {
			outline: '#2e1407',
			shade: '#7a3412',
			body: '#b5581f',
			light: '#e08a4a',
			accent: '#f3b27a',
			accent2: '#7d8088',
			eye: '#1a0b03'
		},
		// No Shiny notes in the bible yet: copper verdigris (a placeholder choice).
		shiny: {
			outline: '#0d2a24',
			shade: '#2a6f5f',
			body: '#45a68c',
			light: '#8fd9c2',
			accent: '#c8f2e4',
			accent2: '#8a6a3a',
			eye: '#061612'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'L-01',
		name: 'The Buckyball',
		family: 'carbon',
		tier: 'legendary',
		visual: 'Soccer-ball-pattern sphere of 60 carbon atoms, glowing softly. Rotates slowly.',
		flavor: 'Sixty atoms, perfectly arranged. Sometimes geometry is enough.',
		lore: 'Buckminsterfullerene (C₆₀), discovered 1985, won a Nobel Prize.',
		form: 'buckyball',
		idle: 'spin',
		palette: {
			outline: '#15161b',
			shade: '#4a4d57',
			body: '#7d818d',
			light: '#c3c7d1',
			accent: '#f2c75c',
			eye: '#0c0d10'
		},
		shiny: {
			outline: '#0b1a12',
			shade: '#1f5a3a',
			body: '#3d9a66',
			light: '#9fe3b8',
			accent: '#f2f27a',
			eye: '#04100a'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'L-02',
		name: 'Star Forger',
		family: 'hydrogen',
		tier: 'legendary',
		visual: 'A miniature star — bright core, plasma halo, occasional flare.',
		flavor: 'Four protons in, one helium out. The universe runs on this trick.',
		lore: null,
		form: 'star',
		idle: 'pulse',
		palette: {
			outline: '#7a2e06',
			shade: '#e0731a',
			body: '#ffb636',
			light: '#fff1a8',
			accent: '#ffffff',
			accent2: '#ff5a2a',
			eye: '#5a1f02'
		},
		shiny: {
			outline: '#0e2a6b',
			shade: '#2f6fe0',
			body: '#7fb2ff',
			light: '#e3efff',
			accent: '#ffffff',
			accent2: '#9a6bff',
			eye: '#08183d'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'L-03',
		name: 'Combustor',
		family: 'oxygen',
		tier: 'legendary',
		visual: 'Flame elemental, multi-color tongues, smoke trail.',
		flavor: "I don't burn. I let others burn.",
		lore: null,
		form: 'flame',
		idle: 'flicker',
		palette: {
			outline: '#4a0f05',
			shade: '#c4321a',
			body: '#ff7a2e',
			light: '#ffd25c',
			accent: '#fff6c9',
			accent2: '#5c5560',
			eye: '#2e0802'
		},
		shiny: {
			outline: '#082c3a',
			shade: '#1f86a8',
			body: '#4cc9e6',
			light: '#bdf3ff',
			accent: '#ffffff',
			accent2: '#5c5560',
			eye: '#04161d'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'M-01',
		name: 'Dopa Prime',
		family: 'dopamine',
		tier: 'mythic',
		visual:
			'The full C₈H₁₁NO₂ molecular structure rendered as a luminous pixel-art mandala. Slow rainbow shimmer across all bonds.',
		flavor: 'You made me. And I made you want to make me again.',
		lore: 'The literal molecular structure of dopamine. The whole point.',
		form: 'molecule',
		idle: 'pulse',
		// Atom colours follow the CPK convention: C grey, O red, N blue.
		palette: {
			outline: '#1a1030',
			shade: '#5b3fa8',
			body: '#9b7bf0',
			light: '#e6dcff',
			accent: '#ff5a5a',
			accent2: '#5aa0ff',
			eye: '#120a24'
		},
		shiny: {
			outline: '#2a1a00',
			shade: '#a8781a',
			body: '#f0c24a',
			light: '#fff2c4',
			accent: '#ff7a5a',
			accent2: '#5ae0ff',
			eye: '#1d1200'
		},
		art: null,
		placeholder: false
	},
	{
		id: 'M-02',
		name: 'The Receptor',
		family: 'dopamine',
		tier: 'mythic',
		visual:
			'A stylized D2 receptor with a Dopa Prime nestled inside, glowing at the moment of binding.',
		flavor: 'Fit. Bind. Fire. Repeat.',
		lore: null,
		form: 'receptor',
		idle: 'pulse',
		palette: {
			outline: '#1c0f2e',
			shade: '#7a3f8f',
			body: '#c06ad6',
			light: '#f2c6ff',
			accent: '#ffe27a',
			accent2: '#9b7bf0',
			eye: '#14081f'
		},
		shiny: {
			outline: '#002624',
			shade: '#0f7a6f',
			body: '#2fd1b8',
			light: '#c4fff4',
			accent: '#ffb36b',
			accent2: '#f0c24a',
			eye: '#001412'
		},
		art: null,
		placeholder: false
	}
];

export function creatureById(id: string): Creature {
	const creature = CREATURES.find((c) => c.id === id);
	if (!creature) throw new RangeError(`Unknown creature: ${id}`);
	return creature;
}
