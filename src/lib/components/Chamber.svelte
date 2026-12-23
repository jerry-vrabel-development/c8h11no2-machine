<script lang="ts">
	// The reaction chamber: where the build-up plays and the card lands.
	// The build-up is the same on every pull, whatever the result (ethics.md:
	// no tells, no fake near-misses). The tier only shows after the drop.
	import type { Snippet } from 'svelte';
	import type { Tier } from '#lib/engine/engine.ts';

	interface Props {
		phase: 'idle' | 'charging' | 'reveal';
		/** How long the build-up lasts: the anticipation sound's length. */
		chargeMs: number;
		/** The tier just revealed; colours the burst after the drop. */
		tier: Tier | null;
		children?: Snippet;
	}

	let { phase, chargeMs, tier, children }: Props = $props();

	const ATOMS = ['C', 'H', 'N', 'O'] as const;
	const BUBBLES = [12, 27, 41, 58, 70, 86] as const;
</script>

<div
	class="chamber phase-{phase} tier-{tier ?? 'none'}"
	style:--charge="{chargeMs}ms"
	style:--tier-colour="var(--c-{tier ?? 'common'})"
>
	<div class="glass" aria-hidden="true">
		<div class="grid"></div>
		<div class="glow"></div>
		<div class="orbit">
			{#each ATOMS as atom, i (atom)}
				<span class="atom" style:--angle="{i * 90}deg">{atom}</span>
			{/each}
		</div>
		<div class="bubbles">
			{#each BUBBLES as left, i (left)}
				<span style:left="{left}%" style:animation-delay="{i * 0.13}s"></span>
			{/each}
		</div>
		{#key phase === 'reveal' ? tier : null}
			{#if phase === 'reveal'}
				<div class="flash"></div>
				<div class="burst"></div>
			{/if}
		{/key}
	</div>
	<div class="content">
		{@render children?.()}
	</div>
</div>

<style>
	/* Let the atoms' orbit radius and angle animate smoothly. */
	@property --radius {
		syntax: '<length>';
		inherits: true;
		initial-value: 72px;
	}
	@property --spin {
		syntax: '<angle>';
		inherits: true;
		initial-value: 0deg;
	}

	.chamber {
		position: relative;
		height: 100%;
		min-height: 0;
		border-radius: 20px;
		border: 2px solid var(--border);
		background: radial-gradient(ellipse at 50% 40%, #151924, #0c0e13 70%);
		box-shadow:
			inset 0 0 0 1px #ffffff06,
			inset 0 -30px 60px #00000060;
		overflow: hidden;
	}

	.glass {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.grid {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(#ffffff07 1px, transparent 1px),
			linear-gradient(90deg, #ffffff07 1px, transparent 1px);
		background-size: 24px 24px;
	}
	.glow {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 260px;
		height: 260px;
		margin: -130px 0 0 -130px;
		border-radius: 50%;
		background: radial-gradient(circle, #c8d4ff55, #8fa2ff22 40%, transparent 70%);
		opacity: 0;
	}

	/* ── The atoms: C, H, N, O ── */
	.orbit {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0;
		height: 0;
		opacity: 0.35;
	}
	.atom {
		position: absolute;
		width: 22px;
		height: 22px;
		margin: -11px 0 0 -11px;
		border-radius: 50%;
		border: 1px solid #ffffff30;
		background: #1b2030;
		color: var(--text);
		font-size: 10px;
		line-height: 20px;
		text-align: center;
		/* Circle the centre, but stay upright: rotate out, then back. */
		transform: rotate(calc(var(--angle) + var(--spin))) translateX(var(--radius))
			rotate(calc(-1 * (var(--angle) + var(--spin))));
	}

	/* ── Bubbles ── */
	.bubbles span {
		position: absolute;
		bottom: -10px;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		border: 1px solid #ffffff40;
		opacity: 0;
	}

	/* ── Charging: same every pull ── */
	.phase-charging {
		animation: shake var(--charge) linear both;
	}
	.phase-charging .glow {
		animation: charge-glow var(--charge) ease-in both;
	}
	.phase-charging .orbit {
		opacity: 1;
		animation: spin var(--charge) cubic-bezier(0.5, 0, 0.9, 0.5) both;
	}
	.phase-charging .bubbles span {
		animation: rise 0.7s ease-in infinite;
	}

	@keyframes charge-glow {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
		to {
			opacity: 1;
			transform: scale(1.15);
		}
	}
	/* Faster and tighter: the atoms spiral in towards the bond. */
	@keyframes spin {
		from {
			--spin: 0deg;
			--radius: 72px;
		}
		to {
			--spin: 900deg;
			--radius: 8px;
		}
	}
	@keyframes rise {
		from {
			transform: translateY(0) scale(0.6);
			opacity: 0;
		}
		30% {
			opacity: 0.8;
		}
		to {
			transform: translateY(-260px) scale(1.2);
			opacity: 0;
		}
	}
	/* The shake grows as the charge builds. */
	@keyframes shake {
		0%,
		30% {
			transform: translate(0, 0);
		}
		40% {
			transform: translate(0.5px, -0.5px);
		}
		50% {
			transform: translate(-1px, 1px);
		}
		60% {
			transform: translate(1.5px, 0);
		}
		70% {
			transform: translate(-1.5px, 1px);
		}
		78% {
			transform: translate(2px, -1px);
		}
		85% {
			transform: translate(-2.5px, 1.5px);
		}
		92% {
			transform: translate(3px, -2px);
		}
		97% {
			transform: translate(-3px, 2px);
		}
		100% {
			transform: translate(0, 0);
		}
	}

	/* ── Reveal: a flash on the drop, then a burst in the tier's colour ── */
	.flash {
		position: absolute;
		inset: 0;
		background: #ffffff;
		animation: flash 0.32s ease-out both;
	}
	.burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 40px;
		height: 40px;
		margin: -20px 0 0 -20px;
		border-radius: 50%;
		border: 3px solid var(--tier-colour);
		box-shadow:
			0 0 24px var(--tier-colour),
			inset 0 0 24px var(--tier-colour);
		animation: burst var(--burst, 0.6s) ease-out both;
	}
	/* Rarer tiers bloom longer, after the result is known. */
	.tier-rare .burst {
		--burst: 0.9s;
	}
	.tier-epic .burst {
		--burst: 1.2s;
	}
	.tier-legendary .burst {
		--burst: 1.8s;
		border-width: 5px;
	}
	.tier-mythic .burst {
		--burst: 2.6s;
		border-width: 6px;
	}
	@keyframes flash {
		from {
			opacity: 0.6;
		}
		to {
			opacity: 0;
		}
	}
	@keyframes burst {
		from {
			opacity: 1;
			transform: scale(0.4);
		}
		to {
			opacity: 0;
			transform: scale(9);
		}
	}

	/* ── The card ── */
	.content {
		position: relative;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 12px;
	}

	@media (prefers-reduced-motion: reduce) {
		.phase-charging,
		.phase-charging .orbit,
		.phase-charging .bubbles span,
		.burst {
			animation: none !important;
		}
		.phase-charging .glow {
			animation: none !important;
			opacity: 0.8;
		}
		.flash {
			animation: none !important;
			opacity: 0;
		}
	}
</style>
