# Changelog

All notable changes to this project. Dates are when the change reached `dev`.

## Unreleased

### Added

- SvelteKit 3 app (Svelte 5, static, prerendered) at the repo root, replacing the plain Vite spike folder (#13).
- `npm run check`: ESLint (type-aware), Prettier, svelte-check and Vitest. 13 unit tests for the tier table, roll and pull timing.
- CI on every pull request into `dev` or `main`; the Pages deploy runs the same checks before publishing.
- Dependabot for npm and GitHub Actions, targeting `dev`.

### Changed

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
