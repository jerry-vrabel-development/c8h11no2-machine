# State of the Project — The C8H11NO2 Machine

> **Status:** Living snapshot. Updated periodically as a "where are we / where are we going" doc.
> **Last updated:** 2026-12-09
> **Purpose:** Read this when you come back after a week away, or when you need to explain the project to someone in 5 minutes.

---

## What we're building, in one paragraph

The C8H11NO2 Machine is a self-aware Progressive Web App that satirizes and
celebrates variable-ratio reinforcement. Users pull a slot/loot mechanism to
collect pixel-art creatures themed to the atoms in the dopamine molecule —
Carbon, Hydrogen, Nitrogen, Oxygen, and the molecule itself as Mythic tier.
Dopamine molecules are the currency; 10,000 fills a reservoir. The satire only
works because we genuinely uphold strong ethical constraints: no real money,
no FOMO mechanics, no dark-pattern notifications, transparency mode showing
real RNG, and a "Compulsion" badge that comes with a gentle note of concern.

## Where we are right now

**v0.1 audio spike complete.** A throwaway Vite + TypeScript + Tone.js
prototype proved the 4-act pull-reveal audio loop (anticipation → drop →
bloom → settle) can feel compelling with fully procedural sound, no audio
files. All six tier reveals were built, the anti-fatigue molecule tick
(±2 semitone variation) was validated as a baseline pattern, and key
implementation gotchas were captured.

The audio is **updated, not locked.** Refinement backlog is documented at
the top of audio-design.md. The project is moving forward with audio as
known-pending refinement rather than blocking on full validation.

**December 2026:** the project is active again after being parked behind
Quest Log (see the 2026-10-23 decision). First step is bringing the repo up
to a professional bar: honest README and docs and a license (#20, merged),
then a tested SvelteKit scaffold with CI on every pull request (#13), then
the game engine (#14).

**Where we're heading next:** v0.3 — Mechanics Complete. Establishing the
architectural foundation the rest of the project will build on. Deliberately
uglier and simpler than the original roadmap suggested — proves the data
flow end-to-end without trying to polish every system.

---

## Decisions made so far

### Locked (in decisions.md)

- **Five card families** map to the atoms in C₈H₁₁NO₂ (C, H, N, O, plus
  Dopamine as Mythic-only)
- **No real money, ever.** Hard rule, non-negotiable.
- **v1.5 game layer** is planned (Medium-weight, Marvel Snap-adjacent depth),
  not v1.0. Card stat blocks designed in now to avoid retrofit later.
- **Audio updated not locked** — v0.1 prototype values documented, refinement
  deferred to post-v0.3.
- **Art never blocks play** (2026-10-23) — procedurally drawn molecule art
  first, commissioned artists from proven demand. See art-plan.md.
- **Svelte** (2026-12-09) — SvelteKit, static and prerendered, for v0.3 on.
  Closes React vs Solid.

### Pending (open issues / decision docs)

- **Pull economy** — recommendation: Option C (stockpile + force-pull). Not
  yet formally locked.
- **Visual aesthetic** — recommendation: retro-lab. Not yet formally locked.
- **Pixel art sourcing** — the 2026-10-23 art plan (procedural art first,
  AI imagery prototype-only) needs reconciling with the older sourcing
  issue (#3). Tracked in #12.
- **Tone.js vs commissioned audio** — effectively decided by v0.1 (procedural
  is sufficient). Commission optional.
- **Auth strategy** — three versions documented in auth-strategy.md. Default
  plan: Version B (no-identity cloud sync) at v0.8.

### GitHub issues created

18 open issues: the original design decisions (#1–#6), doc follow-ups
(#8–#12), and the v0.3 build broken into small pieces (#13–#19: scaffold,
engine, economy, stockpile, creature data, IndexedDB, the full loop).

---

## The full roadmap (current view)

- **v0.1 — Audio spike** ✅ complete
- **v0.3 — Mechanics complete** ← next; scaffold (#13) first
- **v0.5 — Feature-complete alpha** — all systems present, polish low
- **v0.8 — Polish + PWA + (likely) Version B auth**
- **v1.0 — Public launch**
- **v1.5 — Game layer** (planned, not committed until v1.0 ships)
- **Post-v1.5** — speculative (artist editions program, expansion sets, etc.)

---

## Satellite efforts

The app is the core deliverable, but two other workstreams are running
alongside it. These are *parked in separate handoff docs* so they don't
contaminate strategy conversations about the app itself.

### "Dopamine Development" — the book

**Status:** Parked. Handoff prompt ready in `docs/book-concept-handoff.md`.

**What it is:** A book project that uses the C8H11NO2 Machine build as a
running case study about designing engagement loops ethically. Working
thesis: *"Build it honest"* — a practical guide that fills the gap between
manipulation guides (Hooked) and moral hand-wringing (Stolen Focus).

**Strategy:** Three-part structure (The Patterns / The Build / The Framework).
Dev-log writing starts during app development to capture raw material; book
proposal goes out only after v1.0 ships.

**Why it matters to the app:** The book provides credibility with a broader
audience (operators, founders, designers, journalists) that the shipped app
alone wouldn't reach. The two reinforce each other — book gives the app
context, app gives the book proof.

**Current next step:** Open the book-concept-handoff prompt in a separate
conversation when ready to engage a publishing strategist role. Not yet done.

### Social / dev-log presence

**Status:** Not yet established. Discussed but not designed.

**What's implied by the book strategy:** A Substack, blog, or similar venue
where the build gets documented in public. This becomes:
- A built-in audience for app launch
- Raw material for book chapters
- Distribution proof for publishers
- A forcing function for articulating thinking clearly

**Open questions (not yet addressed in any doc):**
- Substack vs personal blog vs Twitter/X thread vs all three?
- Cadence: weekly post? Per-milestone post? Per-decision post?
- Naming: "Dopamine Development" as the venue name, or distinct from book title?
- When to start: now (during v0.3) or at v0.5 when there's more to show?
- What does post #1 actually say?

**Recommendation:** This deserves its own scoping conversation soon — probably
right after we finish scoping v0.3. The dev-log strategy is part of the book
strategy, which is part of the credibility strategy. Worth thinking through
deliberately rather than starting reactively.

---

## What's missing / not yet addressed

Honest list of things this project doesn't yet have an answer for:

- **Domain name** — no domain registered yet
- **Hosting** — GitHub Pages today (deploys from `main`); fine until a
  custom domain or custom headers are needed
- **Art license terms** — code is MIT (2026-12-09); commissioned art
  needs its own terms per artist
- **Privacy policy / about page content** — needed before public launch
- **Analytics strategy** — defaults to none; needs explicit decision before
  launch ("we collect nothing" is itself a position worth stating publicly)
- **Launch strategy** — where to announce (HN, Reddit, Twitter, dev-log
  subscribers)? Timing? Pre-launch list?
- **Trademark / IP** — "C8H11NO2 Machine" as a project name is presumably
  fine but unverified
- **Pixel art commission contracts** — Phase 2 of sourcing plan needs
  template agreements before approaching artists

---

## Health check — how the project actually feels

A periodic gut-check section. Update honestly each time.

**Repo health (2026-12-09, after the scaffold, #13):**
- SvelteKit app at the repo root; the spike's audio and debug panel run in it
- `npm run check` (lint, format, typecheck, tests) runs in CI on every pull
  request; deploys also run it first
- Current tooling (Vite 8, SvelteKit 3, TypeScript 6); `npm audit` is clean
- Fonts self-hosted; no third-party requests
- Game engine done (#14): crypto randomness, tier/family/edition rolls,
  pity timer, tested over 100,000 seeded pulls. Engine state is in
  memory only until saving lands (#18)
- **v0.3 loop done (#19):** pull → creature card → saved → collection.
  13 creatures (three Rares added). Playwright e2e in CI
- Saving done (#18): reload-safe, two-tab-safe, never overwrites a damaged
  save
- Molecule economy and reservoir done (#15). Measured: first reservoir at
  ≈1,280 pulls, not the GDD's ~1,600
- Open design question: pity at 100 makes the real Legendary+ rate
  ≈1.57%, not 1%. Transparency mode must show it (decisions.md)

**Gut check (from the June 2026 snapshot):**
- Design phase is mature; documentation is solid
- v0.1 audio spike validated the core hypothesis
- Architecture is unwritten but conceptually clear
- Scope is well-managed; not feeling overwhelmed
- Ethics framing is holding under pressure
- Energy is sustainable — no burnout signals

**Watch for:**
- v0.3 is genuinely bigger than v0.1; risk of scope creep is real
- Book / dev-log strategy could pull focus from app shipping if not
  carefully managed
- Auth decision at v0.5/v0.8 needs to actually happen, not drift
- Outside ears on audio still owed (post-v0.3 listening sessions)

---

## How to use this doc

- **Update after each milestone.** v0.3 ships? Update.
- **Update when a major decision is made.** Auth chosen? Update.
- **Read this first when returning to the project after a break.**
- **Share this with anyone you want to bring up to speed quickly.**
- **Don't let it get out of sync with reality.** A stale snapshot is
  worse than no snapshot.
