# Roadmap — The C8H11NO2 Machine

> **Status:** Draft v0.2 · **Last updated:** 2026-12-09
> v0.1 is done. v0.3's exit criteria are met on `dev` (2026-12-10, #13–#19): pull → card → save → collection works end to end. Still open from v0.3: the pull stockpile (#16), waiting on the pull-economy decision (#1).

---

## v0.1 — Spike ✅ done (as an audio spike)

**Goal:** Prove the core loop works and feels good.

**What actually shipped:** the spike went audio-first instead of visual-first (see `v0.1-audio-spike.md`). Vite + plain TypeScript + Tone.js, no framework:

- [x] Single pull button → weighted roll across six tiers (no creatures yet)
- [x] Four-act reveal (anticipation → drop → bloom → settle), fully procedural sound
- [x] Debug panel: force a tier, skip or fix the anticipation length
- [x] No persistence, no PWA
- [x] Plays on localhost and on GitHub Pages

**Exit criteria:** You pull, you smile, you want to pull again. If not, the concept needs rethinking before more investment.

## v0.3 — Mechanics complete

**Goal:** All systems present in rough form.

- [x] Tiers with correct drop rates (six tiers, tested over 100,000 pulls)
- [x] All 5 families represented
- [x] At least 10 creatures arted (13, procedural placeholder art)
- [x] Editions: all five (Standard, First Edition, Holo, Shiny, Gold)
- [x] Molecule counter + reservoir
- [x] IndexedDB persistence
- [x] Basic collection grid
- [ ] Pull stockpile (#16, waiting on #1)

**Exit criteria:** Pull → card → save → see it in collection. Full data flow works.

## v0.5 — Feature-complete alpha

**Goal:** Everything from v1 scope present, polish low.

- [ ] All 33 creatures defined and arted
- [ ] All 5 editions
- [ ] 15 badges implemented
- [ ] Sound design layer in (procedural OK)
- [ ] Transparency mode
- [ ] First-run experience
- [ ] Settings screen
- [ ] All screens navigable

**Exit criteria:** Playable end-to-end. Could show a friend without apologizing.

## v0.8 — Polish & PWA

**Goal:** Ship-ready quality.

- [ ] PWA manifest + service worker + offline
- [ ] Installable on iOS, Android, desktop
- [ ] All animations at 60fps on mid-range phone
- [ ] Sound design final
- [ ] Lighthouse PWA score >90
- [ ] Accessibility audit clean
- [ ] Reduced-motion fallback verified
- [ ] Error handling + state recovery

**Exit criteria:** You'd put your name on it publicly.

## v1.0 — Launch

**Goal:** Public release.

- [ ] Hosted on real domain
- [ ] About / credits page
- [ ] Final ethics review pass
- [ ] Share with 5 friends, observe their first 10 minutes
- [ ] Fix the top 3 things they trip on
- [ ] Post somewhere (HN? Show HN?)

## v1.5 — Game layer (planned)

**Goal:** Add a Medium-weight card game that gives cards meaning beyond collecting.

**Scope:**
- Stats already designed in (card-bible.md)
- ~15 keywords with light interactions (Marvel Snap-adjacent depth)
- Solitaire / vs-the-Machine AI opponent only — no multiplayer in v1.5
- 3-round matches, ~5 min each
- 10-card decks built from owned collection
- Wins award molecules → game feeds the pull loop
- Tutorial mode
- Light balance pass on initial keyword set

**Exit criteria:** Game mode is fun enough that users play it after a pull, not just to grind molecules.

**Not in v1.5:** PvP, ranked play, tournaments, alternate game modes.

## Post-v1.5 ideas (not commitments)

- **Trading** — between users, no money, possibly via QR-code-encoded card exchanges
- **Seasonal creatures** — holidays / Nobel announcements bring temporary entries
- **Crafting / fusion** — duplicates combine into something
- **Cloud sync** — optional account, lets you play across devices
- **Sound packs** — different audio aesthetics (chiptune, lab, ambient)
- **Notification mode** — opt-in, satirical, default off, ethics review required first
- **Stats sharing** — generate a shareable card-style image of your progress
- **Other neurotransmitters?** — serotonin (C₁₀H₁₂N₂O), oxytocin, etc. as expansion sets

---

## Anti-roadmap (things we're deliberately not building)

- Real-money store / cosmetics / "tip jar"
- Friend leaderboards
- Trading marketplace (any form involving exchange of value)
- Personalized drop rate tuning per user
- Streak-loss / FOMO mechanics
- Ad integration

If a future feature lands in this list, the answer is no.

---

## 📝 Template usage prompt

```
You are helping evaluate roadmap proposals for "The C8H11NO2 Machine," a small,
ethically-designed satirical PWA. Current version: [fill in].

Project values:
- Small on purpose. Bias toward cutting features.
- Ethical line is non-negotiable (see ethics.md).
- Polish > features.
- Sporadic maintenance — must remain maintainable solo.

When I propose adding something to the roadmap:
1. Does it fit a current milestone, or push another item out?
2. Does it conflict with the anti-roadmap?
3. Estimate effort in evenings (1 evening = 2–3 focused hours).
4. Suggest what to cut to fit it in, if needed.
5. Recommend "yes / yes but later / no, here's why."

Default to "later" unless the feature is in scope for the current milestone.
```
