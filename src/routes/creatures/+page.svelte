<script lang="ts">
	import { resolve } from '$app/paths';
	import CreatureCard from '#lib/components/CreatureCard.svelte';
	import { CREATURES } from '#lib/creatures/creatures.ts';
	import type { Edition } from '#lib/engine/engine.ts';
	import { EDITION_LABEL } from '#lib/tiers.ts';

	const EDITIONS: readonly Edition[] = ['standard', 'first', 'holo', 'shiny', 'gold'];
	let edition = $state<Edition>('standard');
</script>

<svelte:head>
	<title>Creature lab · C8H11NO2 Machine</title>
</svelte:head>

<div class="page">
	<header class="header">
		<a class="back" href={resolve('/')}>← machine</a>
		<h1>Creature lab</h1>
		<p class="intro">
			Every creature written so far, as cards. The art is a placeholder drawn in code from each
			creature's data until an artist's work replaces it (see <code>docs/art-plan.md</code>).
		</p>
	</header>

	<fieldset class="editions">
		<legend>Edition</legend>
		{#each EDITIONS as e (e)}
			<label class:active={edition === e}>
				<input type="radio" name="edition" value={e} bind:group={edition} />
				{EDITION_LABEL[e]}
			</label>
		{/each}
	</fieldset>

	<ul class="grid">
		{#each CREATURES as creature (creature.id)}
			<li><CreatureCard {creature} {edition} /></li>
		{/each}
	</ul>
</div>

<style>
	.page {
		max-width: 1100px;
		margin: 0 auto;
		padding: 24px 20px 64px;
	}
	.header {
		margin-bottom: 20px;
	}
	.back {
		color: var(--text-mid);
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		text-decoration: none;
	}
	.back:hover {
		color: var(--text);
		text-decoration: underline;
	}
	h1 {
		margin: 12px 0 8px;
		font-family: 'Silkscreen', var(--font);
		font-weight: 400;
		font-size: 22px;
		color: var(--text-bright);
	}
	.intro {
		max-width: 60ch;
		line-height: 1.6;
		color: var(--text);
	}
	code {
		color: var(--text-bright);
	}

	/* ── Edition switcher: real radio buttons, styled as chips ── */
	.editions {
		border: none;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-bottom: 24px;
	}
	legend {
		float: left;
		margin-right: 8px;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-mid);
	}
	label {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 32px;
		padding: 4px 12px;
		border: 1px solid var(--border);
		border-radius: 16px;
		font-size: 12px;
		color: var(--text);
		cursor: pointer;
	}
	label.active {
		border-color: var(--text-mid);
		background: #1f242e;
		color: var(--text-bright);
	}
	/* Visually hidden but still focusable; the chip shows the focus ring. */
	input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	label:has(input:focus-visible) {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	/* The check mark carries the selection, not just the colour. */
	label.active::before {
		content: '✓';
	}

	.grid {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(184px, 1fr));
		gap: 20px;
		justify-items: center;
	}
	/* Cards in a row share one height. */
	.grid li {
		display: flex;
	}
</style>
