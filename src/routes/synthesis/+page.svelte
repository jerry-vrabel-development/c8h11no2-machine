<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { loadGame, openGameDb, saveSynthesis, type GameDb } from '#lib/store/db.ts';
	import { creatureById, creatureUnlockedBy } from '#lib/creatures/creatures.ts';
	import {
		ATOM_KINDS,
		RECIPES,
		canMake,
		emptyLab,
		recipeById,
		subscript,
		type Atom,
		type LabState,
		type Recipe
	} from '#lib/engine/synthesis.ts';

	const ATOM_NAME: Readonly<Record<Atom, string>> = {
		C: 'carbon',
		H: 'hydrogen',
		N: 'nitrogen',
		O: 'oxygen'
	};

	let db: GameDb | null = null;
	let lab = $state<LabState>(emptyLab);
	let molecules = $state(0);
	let status = $state<'loading' | 'ready' | 'unavailable' | 'corrupt'>('loading');
	let working = $state(false);
	/** What the last button press did, announced to screen readers. */
	let news = $state('');

	onMount(() => {
		void (async () => {
			try {
				db = await openGameDb();
				const loaded = await loadGame(db);
				if (loaded.status === 'corrupt') {
					status = 'corrupt';
					return;
				}
				lab = loaded.lab;
				molecules = loaded.engine.molecules;
				status = 'ready';
			} catch (error) {
				console.error(error);
				status = 'unavailable';
			}
		})();
	});

	/** Revealed recipes, in the order of the recipe list (simplest first). */
	let known = $derived(RECIPES.filter((r) => lab.known.includes(r.id)));
	let hidden = $derived(RECIPES.length - known.length);

	const isMade = (id: string) => (lab.made[id] ?? 0) > 0;

	/** '2 H + 1 O', 'Tyrosine + 1 O'. Unmade compounds are named by formula. */
	function ingredients(recipe: Recipe): string {
		const parts = [
			...recipe.compounds.map((id) => {
				const c = recipeById(id);
				return isMade(id) ? c.name : subscript(c.formula);
			}),
			...ATOM_KINDS.filter((k) => (recipe.atoms[k] ?? 0) > 0).map((k) => `${recipe.atoms[k]} ${k}`)
		];
		return parts.join(' + ');
	}

	/** Why a recipe can't be made right now, in plain words. */
	function shortfall(recipe: Recipe): string {
		const missing = [
			...recipe.compounds
				.filter((id) => (lab.stock[id] ?? 0) < 1)
				.map((id) => (isMade(id) ? recipeById(id).name : subscript(recipeById(id).formula))),
			...ATOM_KINDS.filter((k) => lab.atoms[k] < (recipe.atoms[k] ?? 0)).map(
				(k) => `${(recipe.atoms[k] ?? 0) - lab.atoms[k]} more ${k}`
			)
		];
		return `needs ${missing.join(', ')}`;
	}

	async function make(recipe: Recipe): Promise<void> {
		if (!db || working) return;
		working = true;
		const firstTime = !isMade(recipe.id);
		try {
			const result = await saveSynthesis(db, recipe.id);
			if (result.status === 'no-game') {
				news = 'Pull the lever first: atoms come from pulls.';
			} else {
				lab = result.lab;
				if (result.status === 'cannot') {
					news = `Not enough for ${recipe.name} any more. Another tab may have used the atoms.`;
				} else if (recipe.id === 'dopamine') {
					news = `You made one molecule of dopamine, and a CO₂. The machine has given you ${molecules.toLocaleString('en-US')} for pulling a lever.`;
				} else {
					news = firstTime
						? `New: ${recipe.name}, ${subscript(recipe.formula)}.`
						: `Made another ${recipe.name}.`;
				}
				if (result.status === 'made') {
					for (const id of result.unlocked) {
						news += ` New creature: ${creatureById(id).name} joins the machine, and its first card is in your collection.`;
					}
				}
			}
		} catch (error) {
			console.error(error);
			news = "That didn't save. Nothing was spent.";
		}
		working = false;
	}
</script>

<svelte:head>
	<title>Synthesis · C8H11NO2 Machine</title>
</svelte:head>

<div class="page">
	<header class="header">
		<a class="back" href={resolve('/')}>← machine</a>
		<h1>Synthesis</h1>
		<p class="intro">
			Every pull gives atoms. Spend them here to make real compounds, all the way to C₈H₁₁NO₂.
		</p>
		<p class="intro small">
			The formulas are real. Snapping atoms together isn't how most of them are really made, but the
			last steps to dopamine follow the body's own route.
		</p>
		{#if status === 'unavailable'}
			<p class="note" role="status">
				This browser isn't letting the game save, so there's no lab to show here.
			</p>
		{:else if status === 'corrupt'}
			<p class="note" role="status">
				Your saved game couldn't be read, so the lab can't be shown. Nothing was deleted; reset it
				from the machine's debug panel to start again.
			</p>
		{/if}
	</header>

	{#if status === 'ready'}
		<section aria-labelledby="atoms-heading">
			<h2 id="atoms-heading" class="sr-only">Your atoms</h2>
			<ul class="atoms">
				{#each ATOM_KINDS as atom (atom)}
					<li class="atom">
						<span class="atom-symbol" aria-hidden="true">{atom}</span>
						<span class="atom-count">{lab.atoms[atom].toLocaleString('en-US')}</span>
						<span class="atom-name">{ATOM_NAME[atom]}</span>
					</li>
				{/each}
			</ul>
		</section>

		<p class="news" aria-live="polite">{news}</p>

		<section aria-labelledby="formulas-heading">
			<h2 id="formulas-heading">Formulas</h2>
			<p class="summary">
				{known.length} found · {Object.keys(lab.made).length} made{hidden > 0
					? ` · ${hidden} still to find`
					: ''}
			</p>
			{#if known.length === 0}
				<p class="empty">
					None yet. A formula shows up here once your pulls have given you the atoms for it.
				</p>
			{/if}
			<ul class="recipes">
				{#each known as recipe (recipe.id)}
					{@const made = isMade(recipe.id)}
					{@const ready = canMake(lab, recipe)}
					{@const creature = creatureUnlockedBy(recipe.id)}
					<li class="recipe" class:made>
						<div class="recipe-head">
							<div class="title">
								<span class="formula">{subscript(recipe.formula)}</span>
								<span class="name">{made ? recipe.name : 'Unknown compound'}</span>
							</div>
							<button
								type="button"
								class="make"
								disabled={!ready || working}
								aria-describedby={ready ? undefined : `why-${recipe.id}`}
								onclick={() => void make(recipe)}
							>
								Make<span class="sr-only"> {made ? recipe.name : subscript(recipe.formula)}</span>
							</button>
						</div>
						<p class="ingredients">
							<span class="label">from</span>
							{ingredients(recipe)}{#if recipe.byproducts.length > 0}
								<span class="label"> · gives off</span>
								{recipe.byproducts.map((id) => subscript(recipeById(id).formula)).join(', ')}
							{/if}
						</p>
						{#if made}
							<p class="fact">{recipe.fact}</p>
						{/if}
						{#if creature}
							<p class="unlock">
								{made ? `Unlocked ${creature.name}` : 'Making this unlocks a creature'}
							</p>
						{/if}
						<p class="held">
							have {lab.stock[recipe.id] ?? 0}{#if !ready}<span class="why" id="why-{recipe.id}">
									· {shortfall(recipe)}
								</span>{/if}
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	.page {
		max-width: 760px;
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
	h2 {
		margin: 8px 0 4px;
		font-family: 'Silkscreen', var(--font);
		font-weight: 400;
		font-size: 15px;
		color: var(--text-bright);
	}
	.intro,
	.note,
	.empty {
		max-width: 60ch;
		line-height: 1.6;
		color: var(--text);
	}
	.note {
		color: var(--text-bright);
	}
	.intro.small {
		margin-top: 6px;
		font-size: 12px;
		color: var(--text-mid);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.atoms {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}
	.atom {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 10px 4px;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface);
	}
	.atom-symbol {
		font-family: 'Silkscreen', var(--font);
		font-size: 20px;
		color: var(--text-bright);
	}
	.atom-count {
		font-size: 18px;
		color: var(--text-bright);
		font-variant-numeric: tabular-nums;
	}
	.atom-name {
		font-size: 10px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--text-mid);
	}

	.news {
		min-height: 1.6em;
		margin-top: 10px;
		line-height: 1.6;
		color: var(--text-bright);
	}
	.summary {
		color: var(--text-mid);
		font-size: 12px;
		margin-bottom: 12px;
	}

	.recipes {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
		gap: 12px;
	}
	.recipe {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 10px 12px;
		border: 1px dashed #2a3140;
		border-radius: 6px;
	}
	/* Made compounds get a solid border and their name: never colour alone. */
	.recipe.made {
		border-style: solid;
		border-color: #3a4256;
		background: var(--surface);
	}
	.recipe-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
	}
	.title {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.formula {
		font-size: 18px;
		color: var(--text-bright);
	}
	.name {
		font-family: 'Silkscreen', var(--font);
		font-size: 12px;
		color: var(--text);
	}
	.recipe:not(.made) .name {
		color: var(--text-mid);
	}
	.ingredients,
	.fact,
	.why,
	.held {
		font-size: 12px;
		line-height: 1.5;
		color: var(--text);
	}
	.unlock {
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--text-bright);
	}
	.unlock::before {
		content: '✦ ';
	}
	.label,
	.why {
		color: var(--text-mid);
	}
	.make {
		flex: none;
		min-width: 72px;
		min-height: 44px;
		padding: 0 16px;
		font: inherit;
		font-size: 12px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--bg);
		background: var(--text-bright);
		border: 0;
		border-radius: 4px;
		cursor: pointer;
	}
	.make:disabled {
		color: var(--text-mid);
		background: transparent;
		border: 1px solid var(--border);
		cursor: not-allowed;
	}
	.make:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
</style>
