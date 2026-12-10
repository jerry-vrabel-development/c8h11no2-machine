<script lang="ts">
	import { PITY_THRESHOLD } from '#lib/engine/engine.ts';
	import { ANTICIPATION_SLIDER_MAX, TIERS, anticipationFromSlider, type Tier } from '#lib/tiers.ts';

	interface Props {
		/** True while a pull is running; forcing a tier waits until it's done. */
		busy: boolean;
		/** Real pulls so far (forced pulls don't count). */
		pullCount: number;
		/** Pulls in a row without a Legendary or Mythic. */
		pityCounter: number;
		skipAnticipation: boolean;
		/** Fixed anticipation length in seconds, or null for the weighted random default. */
		anticipationSeconds: number | null;
		onforce: (tier: Tier) => void;
		onreset: () => void;
	}

	let {
		busy,
		pullCount,
		pityCounter,
		skipAnticipation = $bindable(),
		anticipationSeconds = $bindable(),
		onforce,
		onreset
	}: Props = $props();

	let open = $state(false);
	/** Reset deletes the saved game, so it takes two clicks. */
	let resetArmed = $state(false);

	function onResetClick(): void {
		if (!resetArmed) {
			resetArmed = true;
			return;
		}
		resetArmed = false;
		onreset();
	}
	let slider = $state(0);

	function onSlider(): void {
		anticipationSeconds = anticipationFromSlider(slider);
	}
</script>

<button
	type="button"
	class="open-btn"
	class:active={open}
	aria-expanded={open}
	aria-controls="debug-panel"
	onclick={() => (open = !open)}
>
	DBG<span class="visually-hidden"> — debug panel</span>
</button>

<!-- `inert` keeps the closed panel's controls out of the tab order and away from screen readers. -->
<section id="debug-panel" class:open inert={!open} aria-label="Debug panel">
	<div class="header">
		<h2 class="title">debug</h2>
		<button
			type="button"
			class="close"
			aria-label="Close debug panel"
			onclick={() => (open = false)}
		>
			✕
		</button>
	</div>

	<!-- A first glimpse of transparency mode (ethics.md): the real engine state. -->
	<dl class="section stats">
		<div>
			<dt>pulls</dt>
			<dd>{pullCount}</dd>
		</div>
		<div>
			<dt>pity</dt>
			<dd>{pityCounter} / {PITY_THRESHOLD}</dd>
		</div>
	</dl>

	<div class="section">
		<div class="label" id="force-label">force tier</div>
		<div class="tier-btns" role="group" aria-labelledby="force-label">
			{#each TIERS as tier (tier.name)}
				<button
					type="button"
					class="tier-btn"
					style:color="var(--c-{tier.name})"
					disabled={busy}
					onclick={() => onforce(tier.name)}
				>
					{tier.label}
				</button>
			{/each}
		</div>
	</div>

	<div class="section">
		<button
			type="button"
			class="toggle"
			class:active={skipAnticipation}
			aria-pressed={skipAnticipation}
			onclick={() => (skipAnticipation = !skipAnticipation)}
		>
			skip anticipation
		</button>
	</div>

	<div class="section">
		<label class="label" for="ant-slider">
			anticipation duration
			<span>{anticipationSeconds === null ? 'random' : `${anticipationSeconds.toFixed(2)}s`}</span>
		</label>
		<input
			id="ant-slider"
			type="range"
			class="slider"
			min="0"
			max={ANTICIPATION_SLIDER_MAX}
			step="1"
			disabled={skipAnticipation}
			bind:value={slider}
			oninput={onSlider}
		/>
		<div class="slider-labels" aria-hidden="true">
			<span>random</span><span>0.3s</span><span>1.5s</span>
		</div>
	</div>

	<div class="section">
		<button type="button" class="btn" class:armed={resetArmed} onclick={onResetClick}>
			{resetArmed ? 'confirm: delete saved game' : 'reset all'}
		</button>
		{#if resetArmed}
			<button type="button" class="btn" onclick={() => (resetArmed = false)}>cancel</button>
		{/if}
	</div>
</section>

<style>
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* ── Open button ── */
	.open-btn {
		position: fixed;
		bottom: 16px;
		right: 16px;
		font-family: var(--font);
		font-size: 9px;
		letter-spacing: 0.18em;
		padding: 6px 10px;
		min-height: 24px;
		background: #0e0e12;
		border: 1px solid var(--border);
		color: var(--text-mid);
		cursor: pointer;
		z-index: 200;
		transition:
			border-color 0.15s,
			color 0.15s;
	}
	.open-btn:hover,
	.open-btn.active {
		border-color: #3a3a50;
		color: var(--text);
	}

	/* ── Panel: mobile-first, slides up from the bottom ── */
	#debug-panel {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		background: #0e0e12;
		border-top: 1px solid var(--border);
		padding: 16px 16px 32px;
		font-family: var(--font);
		font-size: 11px;
		color: var(--text-mid);
		letter-spacing: 0.08em;
		z-index: 150;
		transform: translateY(100%);
		transition: transform 0.25s ease;
		max-height: 80vh;
		overflow-y: auto;
	}
	#debug-panel.open {
		transform: translateY(0);
	}

	/* ── Desktop: fixed top-right panel ── */
	@media (min-width: 768px) {
		#debug-panel {
			top: 16px;
			right: 16px;
			bottom: auto;
			left: auto;
			width: 210px;
			border: 1px solid var(--border);
			padding: 12px;
			transform: translateX(calc(100% + 24px));
			transition: transform 0.2s ease;
			max-height: none;
			overflow-y: visible;
		}
		#debug-panel.open {
			transform: translateX(0);
		}
		.open-btn {
			bottom: auto;
			top: 16px;
			right: 16px;
		}
		.open-btn.active {
			right: calc(210px + 24px);
		}
	}

	/* ── Header ── */
	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 14px;
	}
	.title {
		font-size: 9px;
		font-weight: 400;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	.close {
		font-family: var(--font);
		font-size: 11px;
		background: none;
		border: none;
		color: var(--text-mid);
		cursor: pointer;
		min-width: 24px;
		min-height: 24px;
		line-height: 1;
	}
	.close:hover {
		color: var(--text);
	}

	/* ── Engine state ── */
	.stats {
		display: flex;
		gap: 16px;
	}
	.stats dt {
		font-size: 9px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.stats dd {
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}

	/* ── Sections ── */
	.section {
		margin-bottom: 14px;
	}
	.label {
		font-size: 9px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
		margin-bottom: 6px;
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.tier-btns {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.tier-btn,
	.toggle,
	.btn {
		font-family: var(--font);
		font-size: 11px;
		letter-spacing: 0.1em;
		padding: 8px 10px;
		background: var(--surface);
		border: 1px solid var(--border);
		cursor: pointer;
		min-height: 36px;
		transition:
			border-color 0.1s,
			color 0.1s;
	}
	.tier-btn:hover:not(:disabled) {
		border-color: #3a3a50;
	}
	.tier-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.toggle,
	.btn {
		color: var(--text-mid);
		width: 100%;
		text-align: left;
	}
	.toggle.active {
		border-color: #3a3a50;
		color: var(--text-bright);
		background: #16161e;
	}
	/* The check mark carries the on/off state, not just the colour change. */
	.toggle.active::before {
		content: '✓  ';
	}
	.btn.armed {
		border-color: var(--c-mythic);
		color: var(--text-bright);
	}
	.btn + .btn {
		margin-top: 6px;
	}
	.btn:hover {
		border-color: #3a3a50;
		color: var(--text);
	}
	/* While anticipation is skipped the slider is disabled (and says so natively);
	   its labels keep full contrast rather than fading out. */
	.slider:disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}
	.slider {
		width: 100%;
		accent-color: var(--text-mid);
		margin: 6px 0;
	}
	.slider-labels {
		display: flex;
		justify-content: space-between;
		font-size: 9px;
		color: var(--text-mid);
		margin-top: 2px;
	}

	/* Desktop: a mouse doesn't need the big touch targets. */
	@media (min-width: 768px) {
		.tier-btn,
		.toggle,
		.btn {
			min-height: 24px;
			font-size: 9px;
			padding: 4px 8px;
		}
	}
</style>
