# The C8H11NO2 Machine

> A self-aware PWA dopamine machine. Pull the lever, collect pixel-art creatures themed to the atoms of the dopamine molecule, fill the reservoir. Honest about being a Skinner box.

**Status:** Design phase, with the v0.1 procedural-audio prototype running as a SvelteKit app. Next milestone: v0.3, the full pull → card → collection loop. Progress is tracked in [GitHub issues](https://github.com/jerry-vrabel-development/c8h11no2-machine/issues).

## What is this?

`C₈H₁₁NO₂` is the molecular formula for dopamine. This app is a slot/loot-box mechanic dressed up as a chemistry lab, where each pull yields a pixel-art creature themed to one of the atoms — Carbon, Hydrogen, Nitrogen, Oxygen — or, occasionally, the full molecule itself (Mythic tier).

Currency is **dopamine molecules**. Collect 10,000 to fill the reservoir. Multiple editions per creature. Badges for both compulsion and restraint.

## Design philosophy

The mechanic is the satire. We use real variable-ratio reinforcement patterns _and_ show the user the strings. No money changes hands. No FOMO. Reset is one tap away. See [`docs/ethics.md`](docs/ethics.md) for the line.

## What's built so far

The core loop works end to end (v0.3):

- **Pull:** a four-act reveal (anticipation → drop → bloom → settle) with procedural sound in Tone.js, then a creature card. The engine rolls tier, creature, edition and molecules with crypto randomness, has a pity timer, and logs every roll for the coming transparency mode.
- **13 creatures** from the card bible, drawn in code as pixel art until artists come on board, in five editions (Standard, First Edition, Holo, Shiny, Gold).
- **Molecules and the reservoir:** 10,000 to fill the first; a full reservoir guarantees a Mythic.
- **Collection:** every creature and edition you've pulled, with counts; the ones not found yet show their honest odds.
- **Saving** in the browser (IndexedDB), safe across reloads and two open tabs.
- A debug panel (**DBG**) can force any tier and adjust the anticipation, and a creature lab shows every card.

Not yet: the pull stockpile, badges, transparency mode, settings and the PWA install.

It's deployed to GitHub Pages from `main`: https://jerry-vrabel-development.github.io/c8h11no2-machine/

## Development

Needs Node 22.17 or later (CI uses the version in `.nvmrc`).

```bash
npm ci
npm run dev        # http://localhost:5173
```

Sound starts on the first press of PULL, because browsers only allow audio after a user gesture.

| Command           | What it does                                                    |
| ----------------- | --------------------------------------------------------------- |
| `npm run check`   | Everything CI runs except the build: lint, format, types, tests |
| `npm test`        | Unit tests (Vitest)                                             |
| `npm run format`  | Fix formatting (Prettier)                                       |
| `npm run build`   | Static site into `build/`                                       |
| `npm run preview` | Serve the built site locally                                    |

**Branches:** `feature/*` → pull request into `dev` → `dev` → `main`. CI runs on every pull request; a push to `main` deploys to GitHub Pages.

**Layout:**

| Path                  | What's there                                                  |
| --------------------- | ------------------------------------------------------------- |
| `src/lib/tiers.ts`    | Tier table, the roll, pull timing. Pure, with tests beside it |
| `src/lib/audio.ts`    | All the sound (Tone.js), loaded on the first pull             |
| `src/lib/components/` | Svelte components (the debug panel)                           |
| `src/routes/`         | Pages. Every page is prerendered to static HTML               |
| `docs/`               | Design docs and the decision log                              |

## Documentation index

All planning lives in [`docs/`](docs/):

| Doc                                                     | Purpose                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [state-of-the-project.md](docs/state-of-the-project.md) | Where things stand; read this first after a break                                           |
| [PRD.md](docs/PRD.md)                                   | What we're building and why                                                                 |
| [GDD.md](docs/GDD.md)                                   | Mechanics, drop rates, economy                                                              |
| [card-bible.md](docs/card-bible.md)                     | Every creature, every edition                                                               |
| [ethics.md](docs/ethics.md)                             | What we will and won't do                                                                   |
| [visual-style.md](docs/visual-style.md)                 | Palette, typography, motion                                                                 |
| [audio-design.md](docs/audio-design.md)                 | Sound catalog & sourcing                                                                    |
| [wireframes.md](docs/wireframes.md)                     | Screens and IA                                                                              |
| [tech-spec.md](docs/tech-spec.md)                       | Stack, architecture, data model                                                             |
| [auth-strategy.md](docs/auth-strategy.md)               | Options for optional cloud sync (decision pending)                                          |
| [roadmap.md](docs/roadmap.md)                           | Milestones and anti-roadmap                                                                 |
| [game-design-future.md](docs/game-design-future.md)     | v1.5 game layer (speculative)                                                               |
| [art-plan.md](docs/art-plan.md)                         | Art without blocking: art-free playtests, artist partnership, print-and-play card game path |
| [v0.1-audio-spike.md](docs/v0.1-audio-spike.md)         | Audio-first prototype spec + dev handoff prompt                                             |
| [decisions.md](docs/decisions.md)                       | Running log of design decisions                                                             |

Each doc includes a **template usage prompt** at the bottom for working on it with an AI assistant.

## Tech

SvelteKit 3 (Svelte 5, static and prerendered) + TypeScript (strict) + Tone.js, with ESLint, Prettier and Vitest. Fonts are self-hosted; the site makes no requests to other servers. Next: a pure game-engine module (#14) and IndexedDB for saving (#18). See [tech-spec.md](docs/tech-spec.md) and the 2026-12-09 entry in [decisions.md](docs/decisions.md).

## License

Code is under the [MIT License](LICENSE). Creature art commissioned later will carry its own terms agreed with each artist (see [art-plan.md](docs/art-plan.md)).
