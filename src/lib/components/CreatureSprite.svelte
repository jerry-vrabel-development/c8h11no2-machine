<script lang="ts">
	import { asset } from '$app/paths';
	import { drawCreature, spriteRuns, SPRITE_SIZE } from '#lib/art/sprite.ts';
	import type { Creature } from '#lib/creatures/creatures.ts';

	interface Props {
		creature: Creature;
		shiny?: boolean;
		/** Edition finish painted on the creature itself, clipped to its pixels. */
		finish?: 'holo' | 'gold' | null;
		/** Display size in CSS pixels; a multiple of 32 keeps pixels square. */
		size?: number;
		/** Just the outline shape, in one dark colour: a creature not found yet. */
		silhouette?: boolean;
	}

	let { creature, shiny = false, finish = null, size = 128, silhouette = false }: Props = $props();

	const SILHOUETTE = '#2a3140';

	// Unique per instance, so many sprites on one page don't share gradients.
	const uid = $props.id();

	// Hand-made art wins; otherwise the creature is drawn in code from its data.
	// Silhouettes are always drawn in code, so a hand-made image can't leak through.
	let drawn = $derived(silhouette || !creature.art);
	let runs = $derived.by(() => {
		if (!drawn) return [];
		const r = spriteRuns(drawCreature(creature, { shiny }));
		return silhouette ? r.map((run) => ({ ...run, colour: SILHOUETTE })) : r;
	});
	let artSrc = $derived(
		drawn || !creature.art ? null : asset(`/art/${creature.art}` as Parameters<typeof asset>[0])
	);
	let label = $derived(
		silhouette ? 'An undiscovered creature' : `${creature.name}${shiny ? ', Shiny palette' : ''}`
	);
</script>

{#if artSrc}
	<!-- The finish is masked by the image itself, so it only lands on the creature. -->
	<span
		class="art-wrap finish-{finish ?? 'none'}"
		style:--art="url({artSrc})"
		style:width="{size}px"
		style:height="{size}px"
	>
		<img
			class="sprite"
			class:shiny-art={shiny}
			src={artSrc}
			alt={label}
			width={size}
			height={size}
		/>
	</span>
{:else}
	<svg
		class="sprite"
		viewBox="0 0 {SPRITE_SIZE} {SPRITE_SIZE}"
		width={size}
		height={size}
		role="img"
		aria-label={label}
		shape-rendering="crispEdges"
	>
		{#if finish}
			<defs>
				<linearGradient id="{uid}-finish" x1="0" y1="0" x2="1" y2="1">
					{#if finish === 'holo'}
						<stop offset="0" stop-color="#ff6ad5" />
						<stop offset="0.35" stop-color="#7af0ff" />
						<stop offset="0.65" stop-color="#c3ff6a" />
						<stop offset="1" stop-color="#ffd36a" />
					{:else}
						<stop offset="0" stop-color="#fff1b0" />
						<stop offset="0.45" stop-color="#e0a93a" />
						<stop offset="0.55" stop-color="#fff1b0" />
						<stop offset="1" stop-color="#9a6a14" />
					{/if}
				</linearGradient>
			</defs>
		{/if}
		{#each runs as run (`${run.x},${run.y}`)}
			<rect x={run.x} y={run.y} width={run.w} height="1" fill={run.colour} />
		{/each}
		{#if finish}
			<g class="finish finish-{finish}" fill="url(#{uid}-finish)">
				{#each runs as run (`f${run.x},${run.y}`)}
					<rect x={run.x} y={run.y} width={run.w} height="1" />
				{/each}
			</g>
		{/if}
	</svg>
{/if}

<style>
	.sprite {
		display: block;
		image-rendering: pixelated;
	}
	/* Holo: a rainbow foil over the creature. A colour blend shows on pale and dark
	   creatures alike; colour-dodge (visual-style.md) washed the pale ones out. */
	.finish-holo {
		mix-blend-mode: color;
		opacity: 0.4;
	}
	/* Gold: gilded, but the creature's shading still shows through. */
	.finish-gold {
		mix-blend-mode: color;
		opacity: 0.85;
	}

	/* Hand-made art: the same finishes, masked to the image's opaque pixels. */
	.art-wrap {
		position: relative;
		display: block;
	}
	.art-wrap.finish-holo::after,
	.art-wrap.finish-gold::after {
		content: '';
		position: absolute;
		inset: 0;
		mask: var(--art) center / contain no-repeat;
	}
	.art-wrap.finish-holo::after {
		background: linear-gradient(135deg, #ff6ad5, #7af0ff, #c3ff6a, #ffd36a);
		mix-blend-mode: color;
		opacity: 0.4;
	}
	.art-wrap.finish-gold::after {
		background: linear-gradient(135deg, #fff1b0, #e0a93a, #fff1b0, #9a6a14);
		mix-blend-mode: color;
		opacity: 0.85;
	}
	/* Hand-made art has no second palette yet: approximate Shiny with a hue shift
	   (visual-style.md: "hue shift + value adjustment"). */
	.shiny-art {
		filter: hue-rotate(160deg) saturate(1.2);
	}
</style>
