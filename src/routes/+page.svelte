<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import DebugPanel from '#lib/components/DebugPanel.svelte';
	import { initialEngineState, pull as enginePull, type PullResult } from '#lib/engine/engine.ts';
	import { cryptoRng } from '#lib/engine/rng.ts';
	import {
		EDITION_LABEL,
		FAMILY_LABEL,
		counterAfterTick,
		settleEndMs,
		tierByName,
		type Tier,
		type TierDef
	} from '#lib/tiers.ts';

	type Audio = typeof import('#lib/audio.ts');

	let molecules = $state(0);
	let shown = $state(0);
	let revealed = $state<TierDef | null>(null);
	/** The engine's result for the last real pull; null after a forced (debug) pull. */
	let lastPull = $state<PullResult | null>(null);
	// In memory for now; saved to IndexedDB with the rest of the game state in #18.
	let engineState = $state(initialEngineState);
	const rng = cryptoRng();
	let busy = $state(false);
	let audioStatus = $state('press PULL to start the sound');

	let skipAnticipation = $state(false);
	let anticipationSeconds = $state<number | null>(null);

	// Tone.js is only loaded on the first pull: browsers need a user gesture
	// before audio can start, and it keeps ~200KB out of the first page load.
	let audio: Audio | null = null;
	// Bookkeeping only, deliberately not reactive.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const timers = new Set<ReturnType<typeof setTimeout>>();

	function later(ms: number, fn: () => void): void {
		const id = setTimeout(() => {
			timers.delete(id);
			fn();
		}, ms);
		timers.add(id);
	}

	async function ensureAudio(): Promise<Audio> {
		audio ??= await import('#lib/audio.ts');
		if (!audio.isAudioReady()) {
			await audio.initAudio();
			audioStatus = 'audio ready';
		}
		return audio;
	}

	function bloom(a: Audio, tier: Tier): Promise<void> {
		switch (tier) {
			case 'common':
				return a.playBloomCommon();
			case 'uncommon':
				return a.playBloomUncommon();
			case 'rare':
				return a.playBloomRare();
			case 'epic':
				return a.playBloomEpic();
			case 'legendary':
				return a.playBloomLegendary();
			case 'mythic':
				return a.playBloomMythic();
		}
	}

	async function pull(forced?: Tier): Promise<void> {
		if (busy) return;
		busy = true;

		let a: Audio;
		try {
			a = await ensureAudio();
		} catch (error) {
			console.error(error);
			audioStatus = 'sound could not start — try again';
			busy = false;
			return;
		}
		// A forced tier (debug panel) skips the engine and doesn't count as a pull.
		let tier: TierDef;
		if (forced) {
			tier = tierByName(forced);
			lastPull = null;
		} else {
			const next = enginePull(engineState, rng);
			engineState = next.state;
			lastPull = next.result;
			tier = tierByName(next.result.tier);
		}

		// Acts 1 + 2: anticipation and drop
		if (!skipAnticipation) await a.playAnticipationAndDrop(anticipationSeconds ?? undefined);
		revealed = tier;

		// Act 3: bloom. Not awaited: on high tiers the ticks overlap it.
		// A failed bloom loses one sound; the pull still finishes.
		bloom(a, tier.name).catch((error: unknown) => console.error(error));

		// Act 4: settle ticks count the molecules up
		const start = molecules;
		later(tier.tickDelayMs, () => {
			a.playSettle(tier.ticks, (tickIndex) => {
				shown = counterAfterTick(start, tier, tickIndex);
			});
		});

		later(settleEndMs(tier), () => {
			molecules = start + tier.molecules;
			shown = molecules;
			busy = false;
		});
	}

	function reset(): void {
		molecules = 0;
		shown = 0;
		revealed = null;
		lastPull = null;
		engineState = initialEngineState;
	}

	function onVisibilityChange(): void {
		if (!audio) return;
		if (document.hidden) {
			audio.pauseAudio();
			audioStatus = 'paused';
		} else if (audio.isAudioReady()) {
			audio.resumeAudio();
			audioStatus = 'audio ready';
		}
	}

	onDestroy(() => {
		for (const id of timers) clearTimeout(id);
	});
</script>

<svelte:head>
	<title>C8H11NO2 Machine</title>
</svelte:head>

<svelte:document onvisibilitychange={onVisibilityChange} />

<div class="app">
	<header class="header">
		<h1 class="title">
			<span class="formula">C<sub>8</sub>H<sub>11</sub>NO<sub>2</sub></span>
			<span class="subtitle">dopamine synthesis engine</span>
		</h1>
	</header>

	<main class="stage">
		<!-- Announced to screen readers; the tier is named in words, never by colour alone. -->
		<div class="reveal" aria-live="polite">
			{#if revealed}
				<span class="tier-name" style:color="var(--c-{revealed.name})">{revealed.label}</span>
				{#if lastPull}
					<span class="card-line">
						{FAMILY_LABEL[lastPull.family]} · {EDITION_LABEL[lastPull.edition]}
					</span>
				{:else}
					<span class="card-line">forced from the debug panel</span>
				{/if}
			{/if}
		</div>

		<button type="button" class="pull" disabled={busy} onclick={() => void pull()}>PULL</button>

		<div class="counter-wrap">
			<span class="counter-label">molecules</span>
			<span class="counter">{shown}</span>
		</div>
	</main>

	<footer class="footer">
		<a class="lab-link" href={resolve('/creatures')}>creature lab →</a>
		<span class="audio-status">{audioStatus}</span>
	</footer>
</div>

<DebugPanel
	{busy}
	pullCount={engineState.pullCount}
	pityCounter={engineState.pityCounter}
	bind:skipAnticipation
	bind:anticipationSeconds
	onforce={(tier: Tier) => void pull(tier)}
	onreset={reset}
/>

<style>
	.app {
		min-height: 100vh;
		display: grid;
		grid-template-rows: auto 1fr auto;
	}

	/* ── Header ── */
	.header {
		padding: 24px 32px;
		border-bottom: 1px solid var(--border);
	}
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 16px;
	}
	.formula {
		font-size: 15px;
		font-weight: 600;
		color: var(--text-bright);
		letter-spacing: 0.06em;
	}
	.formula sub {
		font-size: 0.7em;
		vertical-align: sub;
	}
	.subtitle {
		font-size: 11px;
		font-weight: 400;
		color: var(--text-mid);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	/* ── Stage ── */
	.stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 40px;
		padding: 48px 24px;
	}
	.reveal {
		min-height: 60px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}
	.card-line {
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.tier-name {
		font-size: 22px;
		font-weight: 600;
		letter-spacing: 0.18em;
		text-transform: uppercase;
	}

	/* ── Pull button ── */
	.pull {
		width: var(--pull-size);
		height: var(--pull-size);
		border-radius: 50%;
		border: 2px solid var(--border);
		background: var(--surface);
		color: var(--text-mid);
		font-family: var(--font);
		font-size: clamp(13px, 2vw, 16px);
		font-weight: 600;
		letter-spacing: 0.22em;
		cursor: pointer;
		box-shadow: inset 0 0 0 1px #ffffff08;
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			color 0.15s ease,
			transform 0.08s ease;
	}
	.pull:hover:not(:disabled) {
		border-color: #2e2e3e;
		color: var(--text);
		box-shadow:
			inset 0 0 0 1px #ffffff10,
			0 0 24px 0 #ffffff06;
	}
	.pull:active:not(:disabled) {
		transform: scale(0.96);
		border-color: #3a3a50;
	}
	.pull:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.pull:focus-visible {
		outline-offset: 6px;
	}

	/* ── Counter ── */
	.counter-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}
	.counter-label {
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.counter {
		font-size: 32px;
		font-weight: 300;
		color: var(--text-bright);
		letter-spacing: 0.08em;
		/* Fixed-width digits so the layout doesn't shift as the number grows. */
		font-variant-numeric: tabular-nums;
		min-width: 5ch;
		text-align: center;
	}

	/* ── Footer ── */
	.footer {
		/* Right padding keeps the status clear of the DBG button on small screens. */
		padding: 16px 88px 16px 32px;
		border-top: 1px solid var(--border);
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
	}
	.lab-link {
		font-size: 10px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.lab-link:hover {
		color: var(--text);
	}
	@media (min-width: 768px) {
		.footer {
			padding-right: 32px;
		}
	}
	.audio-status {
		font-size: 10px;
		letter-spacing: 0.12em;
		color: var(--text-mid);
		text-transform: uppercase;
	}
</style>
