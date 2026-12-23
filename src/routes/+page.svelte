<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Chamber from '#lib/components/Chamber.svelte';
	import CreatureCard from '#lib/components/CreatureCard.svelte';
	import DebugPanel from '#lib/components/DebugPanel.svelte';
	import PullLever from '#lib/components/PullLever.svelte';
	import { catalogFor, creatureById } from '#lib/creatures/creatures.ts';
	import {
		initialEngineState,
		pull as enginePull,
		reservoirTarget,
		type PullResult
	} from '#lib/engine/engine.ts';
	import { cryptoRng } from '#lib/engine/rng.ts';
	import {
		ATOM_KINDS,
		emptyLab,
		receiveAtoms,
		type Atoms,
		type LabState
	} from '#lib/engine/synthesis.ts';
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
		pickAnticipationSeconds,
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
	/** Atoms and compounds; updated with each pull, like the engine state. */
	let lab = $state<LabState>(emptyLab);
	/** Set when a pull reveals a new formula to try. */
	let labNews = $state<string | null>(null);
	/** '+1 C', '+8 C +11 H +1 N +2 O' */
	const atomGain = (atoms: Atoms) =>
		ATOM_KINDS.filter((k) => atoms[k] > 0)
			.map((k) => `+${atoms[k]} ${k}`)
			.join(' ');
	let target = $derived(reservoirTarget(settled.reservoirsFilled));
	const fmt = (n: number) => n.toLocaleString('en-US');
	const rng = cryptoRng();
	let busy = $state(false);
	/** What the chamber is doing: resting, building up, or showing a result. */
	let phase = $state<'idle' | 'charging' | 'reveal'>('idle');
	let chargeMs = $state(0);

	// Saving (IndexedDB). Until the save is read, PULL waits.
	let db: GameDb | null = null;
	let loading = $state(true);
	/** False when the saved game can't be trusted or storage is blocked: play on, save nothing. */
	let canSave = $state(false);
	/** A plain-words note about saving, when something isn't normal. */
	let storageNote = $state<string | null>(null);
	let audioStatus = $state('sound on pull');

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
				lab = loaded.lab;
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
		lab = loaded.lab;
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
			audioStatus = 'no sound — try again';
			busy = false;
			return;
		}
		// A forced tier (debug panel) skips the engine: it plays the sounds but
		// awards nothing and doesn't count as a pull.
		let tier: TierDef;
		let result: PullResult | null = null;
		let newFormulas = 0;
		if (forced) {
			tier = tierByName(forced);
		} else {
			// Creatures unlocked by synthesis join the pool.
			const next = enginePull(engineState, rng, catalogFor(lab.made));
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
			const before = lab.known.length;
			lab = receiveAtoms(lab, result.atoms);
			newFormulas = lab.known.length - before;
			tier = tierByName(result.tier);
		}
		// Clear the stage: the anticipation plays over nothing, the card arrives at the reveal.
		revealed = null;
		lastPull = result;
		reservoirNews = null;
		labNews = null;
		const amount = result?.molecules ?? 0;
		const ticks = result ? settleTicks(tier, amount) : tier.maxTicks;

		// Acts 1 + 2: anticipation and drop. The chamber's build-up and the sound
		// share one duration, and look the same whatever the result.
		if (skipAnticipation) {
			phase = 'idle';
		} else {
			const seconds = anticipationSeconds ?? pickAnticipationSeconds();
			chargeMs = Math.round(seconds * 1000);
			phase = 'charging';
			await Promise.all([
				a.playAnticipationAndDrop(seconds),
				new Promise((resolve) => setTimeout(resolve, chargeMs))
			]);
		}
		revealed = tier;
		phase = 'reveal';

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
			if (newFormulas > 0) {
				labNews =
					newFormulas === 1
						? 'You have the atoms for a new formula. See synthesis.'
						: `You have the atoms for ${newFormulas} new formulas. See synthesis.`;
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
		lab = emptyLab;
		reservoirNews = null;
		labNews = null;
		phase = 'idle';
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
	<header class="top">
		<h1 class="title">
			<span class="formula">C<sub>8</sub>H<sub>11</sub>NO<sub>2</sub></span>
			<span class="subtitle">dopamine synthesis engine</span>
		</h1>
		<div class="count">
			<span class="counter">{fmt(shown)}</span>
			<span class="counter-label">molecules</span>
		</div>
		<div class="reservoir">
			<label class="reservoir-label" for="reservoir">
				reservoir #{settled.reservoirsFilled + 1}
			</label>
			<span class="reservoir-count">{fmt(settled.reservoirLevel)} / {fmt(target)}</span>
			<progress id="reservoir" max={target} value={settled.reservoirLevel}></progress>
		</div>
	</header>

	<main class="machine">
		<Chamber {phase} {chargeMs} tier={revealed?.name ?? null}>
			<!-- Announced to screen readers; the tier is named in words, never by colour alone. -->
			<div class="reveal" aria-live="polite">
				{#if revealed}
					<span class="tier-name" style:color="var(--c-{revealed.name})">{revealed.label}</span>
					{#if lastPull}
						<span class="card-line atoms">{atomGain(lastPull.atoms)} for synthesis</span>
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
					<span class="hint">pull the lever</span>
				{/if}
			</div>
		</Chamber>

		<div class="lever-column">
			<PullLever disabled={busy || loading} held={busy} onpull={() => void pull()} />
		</div>

		<div class="notes">
			<p class="reservoir-news" aria-live="polite">{reservoirNews ?? labNews ?? ''}</p>
			{#if storageNote}
				<p class="storage-note" role="status">{storageNote}</p>
			{/if}
		</div>
	</main>

	<footer class="footer">
		<nav class="links" aria-label="More">
			<a href={resolve('/collection')}>collection</a>
			<a href={resolve('/synthesis')}>synthesis</a>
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
	/* One screen, no scrolling: top strip, the machine, the footer. */
	.app {
		height: 100vh;
		height: 100dvh;
		min-height: 560px;
		max-width: 640px;
		margin: 0 auto;
		display: grid;
		/* minmax(0, …): columns may shrink below their content, so long text
		   truncates instead of widening the page past the screen. */
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto 1fr auto;
	}

	/* ── Top strip ── */
	.top {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 6px 12px;
		padding: 12px 16px 10px;
		border-bottom: 1px solid var(--border);
	}
	.title {
		display: flex;
		flex-direction: column;
		gap: 2px;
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
		font-size: 9px;
		font-weight: 400;
		color: var(--text-mid);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.count {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
	}
	.counter {
		font-size: 22px;
		font-weight: 300;
		color: var(--text-bright);
		letter-spacing: 0.06em;
		font-variant-numeric: tabular-nums;
	}
	.counter-label,
	.reservoir-label,
	.reservoir-count {
		font-size: 9px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.reservoir {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 4px 8px;
	}
	.reservoir-count {
		font-variant-numeric: tabular-nums;
	}
	/* The count is always written out next to the bar: never the bar alone. */
	progress {
		grid-column: 1 / -1;
		width: 100%;
		height: 6px;
		appearance: none;
		border: 1px solid var(--border);
		border-radius: 3px;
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

	/* ── The machine: chamber + lever, side by side ── */
	.machine {
		position: relative;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 8px;
		padding: 12px 8px 12px 12px;
	}
	.lever-column {
		display: flex;
		align-items: center;
	}
	.reveal {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}
	.tier-name {
		font-family: 'Silkscreen', var(--font);
		font-size: 20px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.card-line {
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.card-line.reward {
		color: var(--text-bright);
	}
	.hint {
		font-size: 11px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	/* The card rises out of the chamber. */
	.pulled-card {
		animation: card-rise 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
	@keyframes card-rise {
		from {
			opacity: 0;
			transform: translateY(40px) scale(0.85);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	/* News sits over the bottom of the chamber, so it never moves the lever. */
	.notes {
		position: absolute;
		left: 20px;
		right: 92px;
		bottom: 20px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		pointer-events: none;
	}
	.reservoir-news:empty {
		display: none;
	}
	.reservoir-news,
	.storage-note {
		padding: 8px 10px;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: #0e1116ee;
		font-size: 11px;
		line-height: 1.45;
		color: var(--text-bright);
		text-align: center;
		pointer-events: auto;
	}

	/* ── Footer ── */
	/* One line, fixed height: a change in the status text must not resize the chamber. */
	.footer {
		height: 44px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		/* Right padding keeps the status clear of the DBG button. */
		padding: 10px 76px 10px 16px;
		border-top: 1px solid var(--border);
	}
	.links {
		display: flex;
		gap: 16px;
		flex-shrink: 0;
		white-space: nowrap;
	}
	.audio-status {
		min-width: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.links a,
	.audio-status {
		font-size: 10px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.links a {
		display: inline-block;
		padding: 6px 0;
	}
	.links a:hover {
		color: var(--text);
	}

	@media (prefers-reduced-motion: reduce) {
		.pulled-card {
			animation: none;
		}
	}
</style>
