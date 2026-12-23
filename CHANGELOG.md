# Changelog

All notable changes to this project. Dates are when the change reached `main`.

## Unreleased

### Added

- **Synthesis unlocks creatures.** Seven new creatures (Swamp Bubble, Dewdrop, Whiff, Giggle Gas, Fizzwick, Ozone Wisp, Sapling Spirit) are locked until you make their compound. Making it the first time gives you the card, and from then on it can come up in pulls. Tier rates don't change; the collection shows your own odds and what to make for each locked creature (decisions.md).
- Two new recipes: nitrous oxide (N₂O) and ozone (O₃). Card bible entries and procedural sprites for the seven creatures.
- **Synthesis.** Every pull now gives atoms of its creature's family (more for rarer tiers; a Mythic gives a whole dopamine molecule's worth). Spend them on the new synthesis page to make 18 real compounds, from H₂ and water to caffeine, ending with dopamine made the body's way (phenylalanine → tyrosine → L-DOPA → dopamine + CO₂). A formula shows up once you have the atoms for it; its name and a real fact once you make it. Synthesis gives nothing back to the pull odds (decisions.md, 2026-12-23).
- The reveal says what atoms the pull gave, and the machine mentions when you have the atoms for a new formula.
- Saved games move to schema version 2: older saves get the atoms their pulls would have given.

### Changed

- The machine's footer links to collection and synthesis; the creature lab is linked from the collection page.
- **The machine fits one screen** (down to 360×740, no scrolling): a top strip with the formula, molecule count and reservoir; a reaction chamber with the lever beside it; one-line footer. The card now lands in the chamber, in front of you.
- **A visual build-up**: the chamber glows, bubbles and shakes while the C, H, N and O atoms spiral inwards, lasting exactly as long as the anticipation sound; then a flash on the drop and a burst in the tier's colour (longer for rarer tiers) as the card rises. The build-up is the same on every pull, whatever the result. Reduced motion: a simple glow and fade.
- The anticipation length is picked in one place (`pickAnticipationSeconds`), shared by the sound and the chamber.
- **The PULL button is now a pull lever** (GDD: "Pull lever"): a knob in a slot that can be dragged down, or tapped, clicked, or pressed with Enter or Space. Let go of a drag early and it springs back without pulling. It stays down while a pull runs and springs up when the next one is ready. Still a real button for keyboards and screen readers ("PULL, button").
- Four e2e tests for the lever: full drag, early release, keyboard, held while pulling.

### Fixed

- Dragging the lever with a finger now pulls. A touchscreen sends no click after a drag, and the lever only pulled on a click, so finger drags did nothing (mouse drags and taps worked). A drag past ~70% now pulls when it's let go; the click a mouse sends afterwards is ignored for half a second, and keyboard presses never are. New touch e2e tests on the Android profile.
- The PULL button no longer jumps when a pull starts or a card arrives: the reveal has a fixed space sized for the tallest card, and the stage is anchored to the top. An e2e test checks the button stays put through four pulls.

## 0.3.0 — 2026-12-10

The v0.3 loop: pull → creature card → saved → collection. Every v0.3 roadmap item except the pull stockpile (#16), which waits on the pull-economy decision (#1).

### Added

- **The full loop** (#19): every pull gives a creature card, shown at the reveal. The engine rolls the tier as published, then one of that tier's creatures, weighted by family atom count, and computes each creature's exact odds.
- **Collection** page: found creatures with every edition and count; creatures not found yet as silhouettes with tier, family and honest odds. Cards are saved with each pull, in the same transaction.
- **Three Rare creatures** in the card bible and the app: C-03 Nanotube Serpent, H-02 Tritium Ghost, O-02 Rust Beetle, with new pixel-art forms.
- **Playwright end-to-end tests** in CI, on desktop and an Android profile: the full loop, reload, and reduced motion, with axe checks.
- 12 more unit tests (91 in all), including 200,000 pulls landing on each creature at its computed odds.

### Fixed

- During a new pull's anticipation, the stage showed the previous tier; it's now cleared until the reveal.

- **Saving** (#18): progress, pull history (newest 1,000, with every roll) and settings are kept in IndexedDB, so a reload or a closed tab no longer starts over. Versioned schema with a migration list.
- Each pull is saved atomically before it's shown; a pull rolled in a stale tab is refused and that tab catches up, with a note.
- Plain-words notes when the browser blocks storage or a saved game can't be read; an unreadable save is never overwritten.
- 12 save tests against fake-indexeddb, and browser checks of reload, two tabs, blocked storage and a damaged save.

### Changed

- "Reset all" in the debug panel now asks for a second click, since it deletes the saved game.

- **Molecule economy** (#15): each pull rolls its molecules within the tier's GDD range, recorded for transparency mode. Settle ticks follow the amount (one per molecule, up to the tier's cap).
- **The reservoir**: 10,000 molecules, then 1.5× the last each time; overflow carries over; filling one makes the next pull a guaranteed Mythic. A meter on the machine shows the level as numbers and a bar, and announces a fill.
- 15 more tests (67 in all), including 100,000-pull averages (≈7.09 a pull, ≈7.84 with pity) and a books-balance check over a simulated player.

- **Creature data** (#17): the 10 creatures written in the card bible, as typed data with a validation test. Words are copied from the bible, not invented.
- **Prototype pixel art drawn in code** (`src/lib/art/sprite.ts`, art-plan Phase 0): ten forms on a 32×32 grid with lighting, outline and eyes; Shiny palettes from the bible.
- **Creature cards** in the visual-style layout, with First Edition, Holo, Shiny and Gold finishes and idle animations (still under reduced motion).
- **Creature lab** page (`/creatures`) showing every creature in every edition, linked from the machine.
- A slot for hand-made art: drop a PNG in `static/art/` and name it in the creature's data (see `docs/art-plan.md`).
- Silkscreen pixel font for card names, self-hosted.

### Fixed

- Under reduced motion, infinite animations no longer turn into a strobe.

## 0.2.0 — 2026-12-10

The v0.1 spike rebuilt as a SvelteKit app with the game engine, released in #23.

### Added

- **Game engine** (`src/lib/engine/`, #14): tier, family and edition rolls per GDD §2–4, the pity timer, and First Edition for the first 100 pulls. Pure TypeScript; ESLint blocks browser globals and UI imports there.
- Randomness from `crypto.getRandomValues`, with unbiased integer rolls (rejection sampling). A seeded generator (SFC32) makes tests and replays exact.
- Every pull records its raw rolls, ranges and tables, ready for transparency mode.
- 27 engine and randomness tests, including 100,000-pull runs that match the published rates and confirm the effective Legendary+ rate with pity (≈1.57%).
- The reveal shows the family and edition; the debug panel shows pulls and the pity counter.

- SvelteKit 3 app (Svelte 5, static, prerendered) at the repo root, replacing the plain Vite spike folder (#13).
- `npm run check`: ESLint (type-aware), Prettier, svelte-check and Vitest. 13 unit tests for the tier table, roll and pull timing.
- CI on every pull request into `dev` or `main`; the Pages deploy runs the same checks before publishing.
- Dependabot for npm and GitHub Actions, targeting `dev`.

### Changed

- Pulls use the engine instead of the spike's `Math.random` roll. Forced tiers from the debug panel skip the engine and don't count as pulls. "Reset counter" is now "reset all" and resets the engine too.

- The spike's pull loop and debug panel are now Svelte components; the sound (`src/lib/audio.ts`) is unchanged apart from one fix below.
- Tone.js loads on the first pull instead of with the page (about 61KB gzipped off the first load).
- IBM Plex Mono is self-hosted instead of loaded from Google Fonts.
- Secondary text colour lightened from `#6b6b80` to `#808095`, and the spike's darkest labels (`#3a3a4a`, 1.8:1) now use it, to meet WCAG AA contrast.

### Fixed

- Keyboard focus is visible again; the spike removed the outline from the pull button.
- The closed debug panel's controls could still be reached with Tab and by screen readers; it is now `inert` when closed.
- The tier reveal is announced to screen readers.
- A bloom whose reverb failed to load left its promise pending forever; the error now reaches the caller.
- If the sound fails to start, the pull button comes back with a message instead of staying disabled.
- On phones the DBG button covered the end of the status line.

## 0.1.0 — 2026-06-05

- Audio spike: a pull button with a weighted roll across six tiers and a four-act procedural reveal in Tone.js (anticipation, drop, bloom, settle), with a debug panel. Deployed to GitHub Pages on 2026-06-07.
