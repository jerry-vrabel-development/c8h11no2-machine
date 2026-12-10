<script lang="ts">
	import type { Edition } from '#lib/engine/engine.ts';
	import type { Creature } from '#lib/creatures/creatures.ts';
	import { EDITION_LABEL, FAMILY_LABEL, tierByName } from '#lib/tiers.ts';
	import CreatureSprite from './CreatureSprite.svelte';

	interface Props {
		creature: Creature;
		edition?: Edition;
		/** Sprite size in CSS pixels (32 × scale). */
		size?: number;
	}

	let { creature, edition = 'standard', size = 128 }: Props = $props();

	let tier = $derived(tierByName(creature.tier));
	let tierWord = $derived(tier.label.charAt(0) + tier.label.slice(1).toLowerCase());
	// "Holo edition", but "First Edition", not "First Edition edition".
	let editionWords = $derived(
		edition === 'first' ? EDITION_LABEL.first : `${EDITION_LABEL[edition]} edition`
	);
</script>

<!-- Layout per visual-style.md: family bar, sprite, name, meta line, flavor. -->
<article
	class="card edition-{edition} family-{creature.family}"
	aria-label="{creature.name}, {tierWord} {FAMILY_LABEL[creature.family]}, {editionWords}"
>
	<header class="bar">
		<span class="family">{FAMILY_LABEL[creature.family]}</span>
		<span class="id">{creature.id}</span>
	</header>

	<div class="art" style:--sprite-size="{size}px">
		<div class="idle idle-{creature.idle}">
			<CreatureSprite
				{creature}
				shiny={edition === 'shiny'}
				finish={edition === 'holo' || edition === 'gold' ? edition : null}
				{size}
			/>
		</div>
		{#if edition === 'holo'}
			<div class="sheen" aria-hidden="true"></div>
		{/if}
		{#if edition === 'first'}
			<span class="stamp">1st edition</span>
		{/if}
	</div>

	<div class="text">
		<h3 class="name">{creature.name}</h3>
		<p class="meta">
			<span class="tier" style:color="var(--c-{creature.tier})">{tierWord}</span>
			· {FAMILY_LABEL[creature.family]}
			{#if edition !== 'standard'}· <span class="edition">{EDITION_LABEL[edition]}</span>{/if}
		</p>
		{#if creature.flavor}
			<p class="flavor">“{creature.flavor}”</p>
		{:else}
			<p class="flavor placeholder">Card bible entry still to be written.</p>
		{/if}
	</div>
</article>

<style>
	.card {
		--frame: #2a3140;
		width: calc(var(--sprite-size, 128px) + 56px);
		min-width: 184px;
		height: 100%;
		background: #161a22;
		border: 2px solid var(--frame);
		border-radius: 6px;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	/* ── Family bar (visual-style.md family accents; dark text where the accent is light) ── */
	.bar {
		display: flex;
		justify-content: space-between;
		padding: 6px 10px;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.family-carbon .bar {
		background: #3a3a40;
		color: #e8ecf3;
	}
	.family-hydrogen .bar {
		background: #7bcdec;
		color: #0e1116;
	}
	.family-nitrogen .bar {
		background: #e8e03d;
		color: #0e1116;
	}
	.family-oxygen .bar {
		background: #ff7a6b;
		color: #0e1116;
	}
	.family-dopamine .bar {
		background: linear-gradient(90deg, #ff9a9a, #ffd59a, #b5f0a0, #9ad8ff, #c9a8ff);
		color: #0e1116;
	}

	/* ── Sprite area ── */
	.art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px 0;
		background: radial-gradient(circle at 50% 45%, #1f242e, #161a22 70%);
		overflow: hidden;
	}
	.stamp {
		position: absolute;
		left: 8px;
		bottom: 6px;
		padding: 2px 5px;
		border: 1px solid #c8c8d8;
		border-radius: 2px;
		font-size: 9px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #e8ecf3;
		background: #0e1116cc;
		transform: rotate(-6deg);
	}

	/* ── Text ── */
	.text {
		padding: 10px 12px 14px;
		border-top: 1px solid #2a3140;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.name {
		font-family: 'Silkscreen', var(--font);
		font-size: 15px;
		font-weight: 400;
		letter-spacing: 0.04em;
		color: var(--text-bright);
	}
	.meta {
		font-size: 11px;
		color: var(--text-mid);
		letter-spacing: 0.04em;
	}
	.tier {
		font-weight: 600;
	}
	.edition {
		color: var(--text);
	}
	.flavor {
		font-size: 11px;
		font-style: italic;
		line-height: 1.5;
		color: var(--text);
	}
	.flavor.placeholder {
		color: var(--text-mid);
	}

	/* ── Editions (visual-style.md) ── */
	/* Holo: the rainbow on the creature is in CreatureSprite; this is a slow
	   shimmer passing across the whole art panel. */
	.edition-holo .sheen {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			115deg,
			transparent 20%,
			#ff6ad5 35%,
			#7af0ff 50%,
			#c3ff6a 65%,
			transparent 80%
		);
		background-size: 300% 300%;
		mix-blend-mode: color-dodge;
		opacity: 0.3;
		animation: holo 4s linear infinite;
		pointer-events: none;
	}
	/* Gold: a gilded frame and a warm sheen. */
	.edition-gold {
		--frame: #d4a444;
		border-image: linear-gradient(135deg, #f7e08a, #b07d1c, #f7e08a, #8a5e10) 1;
		border-width: 3px;
	}
	.edition-first {
		--frame: #4a5266;
	}

	@keyframes holo {
		from {
			background-position: 0% 0%;
		}
		to {
			background-position: 100% 100%;
		}
	}

	/* ── Idle animations (2–4 s loops; visual-style.md) ── */
	.idle {
		transform-origin: 50% 60%;
	}
	.idle-sway {
		animation: sway 3s ease-in-out infinite;
	}
	.idle-bob {
		animation: bob 2.4s ease-in-out infinite;
	}
	.idle-spark {
		animation: spark 3s steps(1) infinite;
	}
	.idle-ripple {
		animation: ripple 2s ease-in-out infinite;
	}
	.idle-spin {
		animation: sway 6s ease-in-out infinite;
	}
	.idle-pulse {
		animation: pulse 2.6s ease-in-out infinite;
	}
	.idle-flicker {
		animation: flicker 1.2s steps(2) infinite;
	}
	.idle-fade {
		animation: fade 3.2s ease-in-out infinite;
	}
	.idle-crawl {
		animation: crawl 2.8s steps(4) infinite;
	}
	@keyframes fade {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.65;
		}
	}
	@keyframes crawl {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(2px) rotate(2deg);
		}
		75% {
			transform: translateX(-2px) rotate(-2deg);
		}
	}
	@keyframes sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}
	@keyframes bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-8px);
		}
	}
	@keyframes spark {
		0%,
		90% {
			filter: none;
		}
		93% {
			filter: brightness(1.6);
		}
	}
	@keyframes ripple {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.04, 0.97);
		}
	}
	@keyframes pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.04);
			filter: brightness(1.15);
		}
	}
	@keyframes flicker {
		0%,
		100% {
			transform: scaleY(1);
		}
		50% {
			transform: scaleY(1.04);
		}
	}

	/* Still images for anyone who asks for less motion. */
	@media (prefers-reduced-motion: reduce) {
		.idle,
		.edition-holo .sheen {
			animation: none !important;
		}
	}
</style>
