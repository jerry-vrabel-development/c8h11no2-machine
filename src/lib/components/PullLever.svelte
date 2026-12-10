<script lang="ts">
	// The pull lever (GDD core loop: "Pull lever"). Underneath it's a real
	// <button>: Enter, Space, a tap or a click all pull. With a mouse or a
	// finger it can also be dragged down like a slot-machine lever; let go
	// before ~70% and it springs back without pulling.

	interface Props {
		/** True while the save loads or a pull runs: the lever can't be pulled. */
		disabled: boolean;
		/** True while a pull runs: the lever stays down until it's ready again. */
		held: boolean;
		onpull: () => void;
	}

	let { disabled, held, onpull }: Props = $props();

	/** How far the knob travels, in px (housing 150 − insets 12 − knob 44). */
	const TRAVEL = 94;
	/** Released past this share of the travel, a drag pulls. */
	const THRESHOLD = 0.7;
	/** Movement below this many px counts as a tap, not a drag. */
	const TAP_SLOP = 6;

	let dragging = $state(false);
	let offset = $state(0);
	let startY = 0;
	/** A drag let go too early: swallow the click that follows the pointer-up. */
	let cancelClick = false;

	let knobY = $derived(dragging ? offset : held ? TRAVEL : 0);

	function onpointerdown(event: PointerEvent): void {
		if (disabled || event.button !== 0) return;
		dragging = true;
		offset = 0;
		startY = event.clientY;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function onpointermove(event: PointerEvent): void {
		if (!dragging) return;
		offset = Math.min(TRAVEL, Math.max(0, event.clientY - startY));
	}

	function onpointerup(event: PointerEvent): void {
		if (!dragging) return;
		const moved = event.clientY - startY;
		dragging = false;
		// A real drag that stopped short springs back; taps and full drags go on to the click.
		cancelClick = moved > TAP_SLOP && offset < TRAVEL * THRESHOLD;
		offset = 0;
	}

	function onpointercancel(): void {
		dragging = false;
		offset = 0;
	}

	function onclick(): void {
		if (cancelClick) {
			cancelClick = false;
			return;
		}
		if (!disabled) onpull();
	}
</script>

<button
	type="button"
	class="lever"
	class:dragging
	{disabled}
	aria-busy={held}
	{onclick}
	{onpointerdown}
	{onpointermove}
	{onpointerup}
	{onpointercancel}
>
	<span class="housing" aria-hidden="true">
		<span class="slot"></span>
		<span class="knob" style:transform="translateY({knobY}px)"></span>
	</span>
	<span class="label">PULL</span>
</button>

<style>
	.lever {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		padding: 8px 16px;
		background: none;
		border: none;
		border-radius: 12px;
		color: var(--text-mid);
		font-family: var(--font);
		cursor: grab;
		/* The drag is the lever's, not a page scroll. */
		touch-action: none;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	.lever.dragging {
		cursor: grabbing;
	}
	.lever:disabled {
		cursor: not-allowed;
	}

	.housing {
		position: relative;
		display: block;
		width: 56px;
		height: 150px;
		border-radius: 28px;
		background: var(--surface);
		border: 2px solid var(--border);
		box-shadow: inset 0 0 0 1px #ffffff08;
	}
	.slot {
		position: absolute;
		left: 50%;
		top: 24px;
		bottom: 24px;
		width: 8px;
		transform: translateX(-50%);
		border-radius: 4px;
		background: #050507;
	}
	.knob {
		position: absolute;
		top: 4px;
		left: 50%;
		width: 44px;
		height: 44px;
		margin-left: -22px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffb3b3, var(--c-mythic) 45%, #8f2a2a);
		box-shadow:
			0 3px 0 #5c1a1a,
			0 6px 14px #00000080;
		/* Springs back up; slides down. */
		transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.dragging .knob {
		transition: none;
	}
	.lever:disabled .knob {
		filter: saturate(0.5) brightness(0.8);
	}

	/* An invitation, not a nag: the knob dips a little on hover. */
	.lever:hover:not(:disabled):not(.dragging) .knob {
		transform: translateY(6px) !important;
	}

	.label {
		font-size: clamp(13px, 2vw, 16px);
		font-weight: 600;
		letter-spacing: 0.22em;
		color: var(--text);
	}
	.lever:disabled .label {
		color: var(--text-mid);
	}

	.lever:focus-visible {
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		.knob {
			transition: none;
		}
	}
</style>
