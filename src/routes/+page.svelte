<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import CreatureCard from '#lib/components/CreatureCard.svelte';
	import DebugPanel from '#lib/components/DebugPanel.svelte';
	import { CREATURES, creatureById } from '#lib/creatures/creatures.ts';
	import {
		initialEngineState,
		pull as enginePull,
		reservoirTarget,
		type PullResult
	} from '#lib/engine/engine.ts';
	import { cryptoRng } from '#lib/engine/rng.ts';
	import {
		loadGame,
		openGameDb,
		resetGame,
		savePull,
		saveSettings,
		type GameDb
	} from '#lib/store/db.ts';
	import {
		counterAfterTick,
		settleEndMs,
		settleTicks,
		tierByName,
		type Tier,
		type TierDef
	} from '#lib/tiers.ts';

	type Audio = typeof import('#lib/audio.ts');

	/** The counter as displayed; counts up during the settle ticks. */
	let shown = $state(0);
	let revealed = $state<TierDef | null>(null);
	/** The engine's result for the last real pull; null after a forced (debug) pull. */
	let lastPull = $state<PullResult | null>(null);
	/** The truth: updated the moment a pull is rolled and saved. */
	let engineState = $state(initialEngineState);
	/** What the screen shows; catches up when a pull settles, so nothing is spoiled early. */
	let settled = $state(initialEngineState);
	/** Reservoir news for the last pull, announced to screen readers. */
	let reservoirNews = $state<string | null>(null);
	let target = $derived(reservoirTarget(settled.reservoirsFilled));
	const fmt = (n: number) => n.toLocaleString('en-US');
	const rng = cryptoRng();
	let busy = $state(false);

	// Saving (IndexedDB). Until the save is read, PULL waits.
	let db: GameDb | null = null;
	let loading = $state(true);
	/** False when the saved game can't be trusted or storage is blocked: play on, save nothing. */
	let canSave = $state(false);
	/** A plain-words note about saving, when something isn't normal. */
	let storageNote = $state<string | null>(null);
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

	async function start(): Promise<void> {
		try {
			db = await openGameDb();
			const loaded = await loadGame(db);
			skipAnticipation = loaded.settings.skipAnticipation;
			anticipationSeconds = loaded.settings.anticipationSeconds;
			if (loaded.status === 'corrupt') {
				console.error('Saved game rejected:', loaded.reason);
				storageNote =
					"Your saved game couldn't be read, so this session won't be saved. Nothing was deleted. Reset all (in DBG) starts a new saved game.";
			} else {
				engineState = loaded.engine;
				settled = loaded.engine;
				shown = settled.molecules;
				canSave = true;
			}
		} catch (error) {
			console.error(error);
			db = null;
			storageNote =
				"This browser isn't letting the game save, so progress will be lost when you close the tab.";
		}
		loading = false;
	}

	onMount(() => {
		void start();
	});

	// Remember the debug settings once the saved ones have been read.
	$effect(() => {
		const settings = { skipAnticipation, anticipationSeconds };
		if (db && !loading) saveSettings(db, settings).catch((e: unknown) => console.error(e));
	});

	/** The saved game moved on in another tab: show it instead of our stale copy. */
	async function reloadFromStorage(): Promise<void> {
		if (!db) return;
		const loaded = await loadGame(db);
		if (loaded.status === 'corrupt') return;
		engineState = loaded.engine;
		settled = loaded.engine;
		shown = settled.molecules;
		revealed = null;
		lastPull = null;
		storageNote = 'Your game was updated in another tab, so this one has caught up. Pull again.';
	}

	async function pull(forced?: Tier): Promise<void> {
		if (busy || loading) return;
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
		// A forced tier (debug panel) skips the engine: it plays the sounds but
		// awards nothing and doesn't count as a pull.
		let tier: TierDef;
		let result: PullResult | null = null;
		if (forced) {
			tier = tierByName(forced);
		} else {
			const next = enginePull(engineState, rng, CREATURES);
			// Save first: the pull only counts once it's stored.
			if (canSave && db) {
				try {
					if ((await savePull(db, next.result, next.state)) === 'conflict') {
						await reloadFromStorage();
						busy = false;
						return;
					}
				} catch (error) {
					console.error(error);
					canSave = false;
					storageNote =
						"Saving stopped working, so progress from here won't be kept after you close the tab.";
				}
			}
			engineState = next.state;
			result = next.result;
			tier = tierByName(result.tier);
		}
		// Clear the stage: the anticipation plays over nothing, the card arrives at the reveal.
		revealed = null;
		lastPull = result;
		reservoirNews = null;
		const amount = result?.molecules ?? 0;
		const ticks = result ? settleTicks(tier, amount) : tier.maxTicks;

		// Acts 1 + 2: anticipation and drop
		if (!skipAnticipation) await a.playAnticipationAndDrop(anticipationSeconds ?? undefined);
		revealed = tier;

		// Act 3: bloom. Not awaited: on high tiers the ticks overlap it.
		// A failed bloom loses one sound; the pull still finishes.
		bloom(a, tier.name).catch((error: unknown) => console.error(error));

		// Act 4: settle ticks count the molecules up
		const start = settled.molecules;
		later(tier.tickDelayMs, () => {
			a.playSettle(ticks, (tickIndex) => {
				shown = counterAfterTick(start, amount, ticks, tickIndex);
			});
		});

		later(settleEndMs(tier, ticks), () => {
			settled = engineState;
			shown = settled.molecules;
			if (result?.filledReservoir) {
				reservoirNews = `Reservoir #${result.filledReservoir} filled. Your next pull is a guaranteed Mythic.`;
			}
			busy = false;
		});
	}

	async function reset(): Promise<void> {
		if (db) {
			try {
				await resetGame(db);
				canSave = true;
				storageNote = null;
			} catch (error) {
				console.error(error);
			}
		}
		settled = initialEngineState;
		reservoirNews = null;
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
					{#if lastPull.reservoirReward}
						<span class="card-line reward">reservoir reward</span>
					{/if}
					<div class="pulled-card">
						<CreatureCard
							creature={creatureById(lastPull.creatureId)}
							edition={lastPull.edition}
							size={96}
						/>
					</div>
				{:else}
					<span class="card-line">forced from the debug panel · not counted</span>
				{/if}
			{:else if !busy && settled.pullCount === 0}
				<span class="hint">pull to synthesise a creature</span>
			{/if}
		</div>

		<button
			type="button"
			class="pull"
			disabled={busy || loading}
			aria-busy={loading}
			onclick={() => void pull()}
		>
			PULL
		</button>

		<div class="counter-wrap">
			<span class="counter-label">molecules</span>
			<span class="counter">{fmt(shown)}</span>
		</div>

		<div class="reservoir">
			<label class="reservoir-label" for="reservoir">
				reservoir #{settled.reservoirsFilled + 1}
			</label>
			<progress id="reservoir" max={target} value={settled.reservoirLevel}></progress>
			<span class="reservoir-count">{fmt(settled.reservoirLevel)} / {fmt(target)}</span>
			<p class="reservoir-news" aria-live="polite">{reservoirNews ?? ''}</p>
		</div>

		{#if storageNote}
			<p class="storage-note" role="status">{storageNote}</p>
		{/if}
	</main>

	<footer class="footer">
		<nav class="links" aria-label="More">
			<a class="lab-link" href={resolve('/collection')}>collection →</a>
			<a class="lab-link" href={resolve('/creatures')}>creature lab →</a>
		</nav>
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
	onreset={() => void reset()}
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
	/* Anchored to the top, not centred: anything that appears below the button
	   (a note, the reservoir message) must not move it. */
	.stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 32px;
		padding: 40px 24px;
	}
	/* A fixed space for the reveal, so the PULL button never moves when the stage
	   clears or a card arrives. Sized for the tallest card (317.5px at size 96,
	   measured 2026-12-10) plus the tier name and the reward line. min-height,
	   so a taller future card grows the space instead of overlapping the button;
	   the e2e test then flags the moving button. */
	.reveal {
		min-height: 380px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 8px;
	}
	.hint {
		margin-top: 150px;
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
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

	/* ── Reservoir ── */
	.reservoir {
		display: grid;
		grid-template-columns: auto auto;
		justify-content: space-between;
		gap: 6px 16px;
		width: min(320px, 100%);
	}
	.reservoir-label,
	.reservoir-count {
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.reservoir-count {
		grid-row: 1;
		grid-column: 2;
		font-variant-numeric: tabular-nums;
		justify-self: end;
	}
	/* The count is always written out next to the bar: never the bar alone. */
	progress {
		grid-column: 1 / -1;
		width: 100%;
		height: 8px;
		appearance: none;
		border: 1px solid var(--border);
		border-radius: 4px;
		background: var(--surface);
		overflow: hidden;
	}
	progress::-webkit-progress-bar {
		background: var(--surface);
	}
	progress::-webkit-progress-value {
		background: var(--text);
	}
	progress::-moz-progress-bar {
		background: var(--text);
	}
	.reservoir-news {
		grid-column: 1 / -1;
		min-height: 1.5em;
		font-size: 11px;
		letter-spacing: 0.06em;
		color: var(--text-bright);
		text-align: center;
	}
	.storage-note {
		max-width: 40ch;
		padding: 10px 14px;
		border: 1px solid var(--border);
		border-radius: 4px;
		font-size: 11px;
		line-height: 1.5;
		color: var(--text-bright);
		text-align: center;
	}
	.pulled-card {
		animation: card-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	@keyframes card-in {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.links {
		display: flex;
		gap: 16px;
		flex-wrap: wrap;
	}
	.card-line.reward {
		color: var(--text-bright);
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
