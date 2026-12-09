# The C8H11NO2 Machine

> A self-aware PWA dopamine machine. Pull the lever, collect pixel-art creatures themed to the atoms of the dopamine molecule, fill the reservoir. Honest about being a Skinner box.

**Status:** Design phase, with a working procedural-audio prototype in [`c8h11no2-machine/`](c8h11no2-machine/) (v0.1). Next milestone: v0.3, the full pull → card → collection loop, built in Svelte. Progress is tracked in [GitHub issues](https://github.com/jerry-vrabel-development/c8h11no2-machine/issues).

## What is this?

`C₈H₁₁NO₂` is the molecular formula for dopamine. This app is a slot/loot-box mechanic dressed up as a chemistry lab, where each pull yields a pixel-art creature themed to one of the atoms — Carbon, Hydrogen, Nitrogen, Oxygen — or, occasionally, the full molecule itself (Mythic tier).

Currency is **dopamine molecules**. Collect 10,000 to fill the reservoir. Multiple editions per creature. Badges for both compulsion and restraint.

## Design philosophy

The mechanic is the satire. We use real variable-ratio reinforcement patterns *and* show the user the strings. No money changes hands. No FOMO. Reset is one tap away. See [`docs/ethics.md`](docs/ethics.md) for the line.

## What's built so far

The **v0.1 audio spike**: one button, a weighted roll across six tiers, and a four-act reveal (anticipation → drop → bloom → settle) made entirely with procedural sound in Tone.js. No audio files. A debug panel can force any tier and adjust the anticipation length. It's a prototype to test how the pull *feels*; there are no creatures, collection or saving yet.

It's deployed to GitHub Pages from `main`: https://jerry-vrabel-development.github.io/c8h11no2-machine/

### Run it locally

Needs Node 20 or later.

```bash
cd c8h11no2-machine
npm ci
npm run dev
```

Then open http://localhost:5173/c8h11no2-machine/ and press the button. Sound starts on the first press, because browsers only allow audio after a user gesture.

## Documentation index

All planning lives in [`docs/`](docs/):

| Doc | Purpose |
|---|---|
| [state-of-the-project.md](docs/state-of-the-project.md) | Where things stand; read this first after a break |
| [PRD.md](docs/PRD.md) | What we're building and why |
| [GDD.md](docs/GDD.md) | Mechanics, drop rates, economy |
| [card-bible.md](docs/card-bible.md) | Every creature, every edition |
| [ethics.md](docs/ethics.md) | What we will and won't do |
| [visual-style.md](docs/visual-style.md) | Palette, typography, motion |
| [audio-design.md](docs/audio-design.md) | Sound catalog & sourcing |
| [wireframes.md](docs/wireframes.md) | Screens and IA |
| [tech-spec.md](docs/tech-spec.md) | Stack, architecture, data model |
| [auth-strategy.md](docs/auth-strategy.md) | Options for optional cloud sync (decision pending) |
| [roadmap.md](docs/roadmap.md) | Milestones and anti-roadmap |
| [game-design-future.md](docs/game-design-future.md) | v1.5 game layer (speculative) |
| [art-plan.md](docs/art-plan.md) | Art without blocking: art-free playtests, artist partnership, print-and-play card game path |
| [v0.1-audio-spike.md](docs/v0.1-audio-spike.md) | Audio-first prototype spec + dev handoff prompt |
| [decisions.md](docs/decisions.md) | Running log of design decisions |

Each doc includes a **template usage prompt** at the bottom for working on it with an AI assistant.

## Tech

- **Now (v0.1 spike):** Vite + TypeScript (strict) + Tone.js, no framework.
- **Next (v0.3):** SvelteKit (static, prerendered) + TypeScript, a pure game-engine module, IndexedDB for saving, Vitest and CI on every pull request. See [tech-spec.md](docs/tech-spec.md) and the 2026-12-09 entry in [decisions.md](docs/decisions.md).

## License

Code is under the [MIT License](LICENSE). Creature art commissioned later will carry its own terms agreed with each artist (see [art-plan.md](docs/art-plan.md)).
