<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import CreatureCard from '#lib/components/CreatureCard.svelte';
	import CreatureSprite from '#lib/components/CreatureSprite.svelte';
	import { CREATURES, catalogFor } from '#lib/creatures/creatures.ts';
	import { recipeById, subscript } from '#lib/engine/synthesis.ts';
	import { creatureOdds, type Edition } from '#lib/engine/engine.ts';
	import { loadCollection, loadGame, openGameDb, type CardRecord } from '#lib/store/db.ts';
	import { EDITION_LABEL, FAMILY_LABEL, tierByName } from '#lib/tiers.ts';

	/** Rarest first: the edition a found creature is shown in. */
	const EDITION_RANK: readonly Edition[] = ['gold', 'shiny', 'holo', 'first', 'standard'];
	const EDITIONS_TOTAL = EDITION_RANK.length;
	/** Compounds made in synthesis: they decide which creatures pulls can give. */
	let made = $state<Readonly<Record<string, number>>>({});
	/** This player's odds: unlocked creatures share their tier with the others. */
	let odds = $derived(creatureOdds(catalogFor(made)));

	let cards = $state<CardRecord[]>([]);
	let pulls = $state(0);
	let status = $state<'loading' | 'ready' | 'unavailable' | 'corrupt'>('loading');

	onMount(() => {
		void (async () => {
			try {
				const db = await openGameDb();
				const loaded = await loadGame(db);
				if (loaded.status === 'corrupt') {
					status = 'corrupt';
					return;
				}
				pulls = loaded.engine.pullCount;
				made = loaded.lab.made;
				cards = await loadCollection(db);
				status = 'ready';
			} catch (error) {
				console.error(error);
				status = 'unavailable';
			}
		})();
	});

	let byCreature = $derived(
		new Map(
			CREATURES.map((c) => [
				c.id,
				cards
					.filter((card) => card.creatureId === c.id)
					.sort((a, b) => EDITION_RANK.indexOf(a.edition) - EDITION_RANK.indexOf(b.edition))
			])
		)
	);
	let found = $derived(CREATURES.filter((c) => (byCreature.get(c.id)?.length ?? 0) > 0).length);

	const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
	const oneIn = (p: number) => Math.round(1 / p).toLocaleString('en-US');
</script>

<svelte:head>
	<title>Collection · C8H11NO2 Machine</title>
</svelte:head>

<div class="page">
	<header class="header">
		<nav class="nav" aria-label="Pages">
			<a class="back" href={resolve('/')}>← machine</a>
			<a class="back" href={resolve('/creatures')}>creature lab →</a>
		</nav>
		<h1>Collection</h1>
		{#if status === 'ready'}
			<p class="summary">
				{found} of {CREATURES.length} creatures found · {cards.length} of {CREATURES.length *
					EDITIONS_TOTAL} cards · {pulls.toLocaleString('en-US')} pulls
			</p>
		{:else if status === 'unavailable'}
			<p class="note" role="status">
				This browser isn't letting the game save, so there's no collection to show here.
			</p>
		{:else if status === 'corrupt'}
			<p class="note" role="status">
				Your saved game couldn't be read, so the collection can't be shown. Nothing was deleted;
				reset it from the machine's debug panel to start again.
			</p>
		{/if}
	</header>

	{#if status === 'ready'}
		<ul class="grid">
			{#each CREATURES as creature (creature.id)}
				{@const owned = byCreature.get(creature.id) ?? []}
				{@const tierWord = titleCase(tierByName(creature.tier).label)}
				<li>
					{#if owned.length > 0}
						<CreatureCard {creature} edition={owned[0]!.edition} size={96} />
						<p class="owned">
							{#each owned as card, i (card.key)}{i > 0 ? ' · ' : ''}{EDITION_LABEL[card.edition]}
								×{card.count}{/each}
						</p>
					{:else}
						<article
							class="unknown"
							aria-label="{odds.has(creature.id)
								? 'Not found yet'
								: 'Locked'}: a {tierWord} {FAMILY_LABEL[creature.family]} creature"
						>
							<div class="unknown-art">
								<CreatureSprite {creature} silhouette size={96} />
							</div>
							<p class="unknown-name">{odds.has(creature.id) ? 'Not found yet' : 'Locked'}</p>
							<p class="unknown-meta">{tierWord} · {FAMILY_LABEL[creature.family]}</p>
							{#if odds.has(creature.id)}
								<!-- Honest odds (ethics.md): the plain chance on an ordinary pull. -->
								<p class="unknown-odds">about 1 in {oneIn(odds.get(creature.id) ?? 0)} pulls</p>
							{:else if creature.unlockedBy}
								<p class="unknown-odds">
									make {subscript(recipeById(creature.unlockedBy).formula)} in synthesis to unlock
								</p>
							{/if}
						</article>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.page {
		max-width: 1100px;
		margin: 0 auto;
		padding: 24px 20px 64px;
	}
	.header {
		margin-bottom: 24px;
	}
	.nav {
		display: flex;
		justify-content: space-between;
		gap: 16px;
	}
	.back {
		color: var(--text-mid);
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.back:hover {
		color: var(--text);
	}
	h1 {
		margin: 12px 0 8px;
		font-family: 'Silkscreen', var(--font);
		font-weight: 400;
		font-size: 22px;
		color: var(--text-bright);
	}
	.summary {
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}
	.note {
		max-width: 60ch;
		line-height: 1.6;
		color: var(--text-bright);
	}

	.grid {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(184px, 1fr));
		gap: 20px;
		justify-items: center;
	}
	.grid li {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}
	.owned {
		max-width: 184px;
		font-size: 11px;
		color: var(--text);
		text-align: center;
		line-height: 1.5;
	}

	.unknown {
		width: 184px;
		height: 100%;
		min-height: 260px;
		border: 2px dashed #2a3140;
		border-radius: 6px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 16px 12px;
		text-align: center;
	}
	.unknown-art {
		margin-bottom: 8px;
	}
	.unknown-name {
		font-family: 'Silkscreen', var(--font);
		font-size: 13px;
		color: var(--text-mid);
	}
	.unknown-meta,
	.unknown-odds {
		font-size: 11px;
		color: var(--text-mid);
	}
</style>
