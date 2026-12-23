# Design Decisions Log

> Running log of design decisions. Newest at the top. Each entry: **date — decision — context — alternatives considered**.
> When you find yourself re-arguing a settled point, add it here.

---

## Format

```
### YYYY-MM-DD — [Short decision title]

**Decision:** One-line statement of what we decided.

**Context:** Why this came up.

**Alternatives considered:**
- Option A — why rejected
- Option B — why rejected

**Trade-offs accepted:** What we knowingly gave up.

**Revisit when:** Conditions under which this should be reopened.
```

---

## Entries

### 2026-12-23 — Synthesis unlocks creatures

**Decision:** Seven creatures are locked until you make a compound: Swamp Bubble (CH₄, Carbon Common), Dewdrop (H₂O, Hydrogen Common), Whiff (NH₃, Nitrogen Uncommon), Giggle Gas (N₂O, Nitrogen Uncommon), Fizzwick (H₂O₂, Oxygen Uncommon), Ozone Wisp (O₃, Oxygen Rare) and Sapling Spirit (glucose, Oxygen Epic). Making the compound the first time gives you the creature's card, in the same save, and from then on it can come up in pulls. Two recipes were added for them: N₂O and O₃.

**Context:** Jerry's review: the loop only ran one way. Cards fed molecules and atoms, but nothing made in synthesis touched the collection. Unlocks close the loop: pulls → atoms → compounds → new creatures → pulls. Jerry approved the creatures and chose tiers that match the effort (median ~10 pulls for methane or water, ~33 for ozone, ~65 for glucose).

**Rules:**
- Unlocks add to what you can find; they don't improve odds. Each tier's rate stays as published. An unlocked creature shares its tier, weighted by family like any other, so the creatures already in that tier come up a little less often. The collection shows each player's own odds, and locked creatures show what to make.
- No unlock is Legendary or Mythic (tested): synthesis can't buy the top tiers.
- An unlock is permanent: it's recorded by the compound being made, which never un-happens.

**Alternatives considered:** joining pulls only, with no card on making (less payoff); breaking duplicate cards into atoms (makes cards a resource, but nudges pulling for atoms; parked).

**Revisit when:** more creatures are written, or if players feel the base creatures thin out too much.

---

### 2026-12-23 — Synthesis: atoms from pulls make real compounds

**Decision:** Every pull also gives atoms of its creature's family: 1 for a Common or Uncommon, 3 for a Rare, 5 for an Epic, 8 for a Legendary, and a Mythic (always Dopamine) gives one dopamine molecule's worth (8 C, 11 H, 1 N, 2 O). Atoms are spent on a synthesis page to make real compounds. A formula is revealed (formula shown, name hidden) the first time you have the atoms for it, or, for a recipe made from compounds, once you've made each ingredient; it stays revealed. The name and one line of real chemistry appear once you make it. The chain ends at dopamine, made the body's way: phenylalanine → tyrosine (+O) → L-DOPA (+O) → dopamine, giving off CO₂.

**Context:** Jerry's feedback: "when you collect certain molecules, you should be able to make something new with it." Collecting alone didn't feel like chemistry. He chose atoms from pulls as the currency and hidden-until-hinted recipes.

**Measured (200,000 seeded pulls, the real catalog):** atoms per pull ≈ 0.60 C, 0.55 H, 0.25 N, 0.10 O. Oxygen is the scarce one, as in the molecule. Median pulls before you can afford: H₂ 4, CH₄ 9, H₂O 11, O₂ 22, caffeine 30, phenylalanine 31, glucose 65, the whole route to dopamine 44 (10% of players by 25, 90% by 86).

**Rules kept honest:**
- Every formula is real and every recipe balances (atoms in = atoms out, by-products included); a unit test checks both. Snapping atoms together isn't how most of these are really made: the page says so up front, and only the dopamine route follows a real pathway. The hydroxylation steps are simplified to "+1 O" (the real enzymes use O₂ and a cofactor and give off water).
- Synthesis gives nothing back to the pull loop: no extra molecules, no reservoir boost, no better odds. It's a place to spend, not a reason to pull more (ethics.md).
- No timers, no expiring recipes, no "only N left".
- Atoms are saved in the same transaction as the pull; a synthesis is worked out from the saved lab inside one transaction, so two tabs can't spend the same atoms twice.
- Saves from before synthesis get the atoms their pulls would have given, counted from the collection (schema version 2).

**Alternatives considered:**
- Spending molecules — the molecule counter is the satire's score and feeds the reservoir; spending it would turn it into a currency.
- A reservoir boost for compounds — rejected: it makes synthesis another lever to pull harder.
- Recipes all visible from the start — less discovery; fully hidden — no way to know what to aim for.

**Trade-offs accepted:** Nitrogen comes almost entirely from Bolt Mite (the only Uncommon), so it's plentiful while Oxygen is rare; that skew follows the creature list and will shift as creatures are added. Creature unlocks from compounds are proposed but not built: they need new creatures written and approved first.

**Revisit when:** creature unlocks are approved, or the creature list changes the atom rates.

---

> Entries before 2026-10-23 were first logged without a day; their dates are the day each entry was committed to this repo.

### 2026-12-10 — The pull control is a lever, not a button

**Decision:** Replace the round PULL button with a pull lever (Jerry spotted that "pull" on a button reads wrong). It can be dragged down, or tapped, clicked, or triggered with Enter/Space; underneath it stays a native `<button>` named "PULL".

**Context:** The GDD's core loop and the first-run copy already say "pull a lever"; only the wireframe drew a button. "Pull" is the game's verb throughout (pulls, pity pulls, pulls a day), so renaming to "Push" would fight every other doc.

**Trade-offs accepted:** The lever uses `touch-action: none`, so a page scroll can't start on the lever itself. A drag released before 70% springs back without pulling, which is deliberate: an aborted pull shouldn't count.

---

### 2026-12-10 — Pulls give written creatures: tier first, then creature by family weight

**Decision:** (#19, Jerry's call between "unidentified specimen" cards and "only roll what exists")
1. The **tier roll stays as published** (60 / 25 / 10 / 4 / 0.9 / 0.1%).
2. Then the engine picks **one of that tier's written creatures**, weighted by its family's atom count (C 8, H 11, N 1, O 2, Dopamine 1). The pull's family is that creature's family.
3. The engine computes **each creature's exact odds** (`creatureOdds`), so transparency mode and the collection can show true per-creature chances.
4. Every tier must have at least one creature (enforced and tested). The Rare tier was empty, so three Rares were added to the card bible: C-03 Nanotube Serpent, H-02 Tritium Ghost, O-02 Rust Beetle (drafted from the bible's own suggestions, approved by Jerry).

**Context:** With only 13 creatures, many tier × family slots are empty. Placeholder cards would need migrating when real creatures fill those slots; rolling only existing creatures without keeping the tier roll would have dropped the Rare tier and made the published odds false.

**Consequences:** Family rates now depend on which creatures exist; e.g. every Uncommon is Bolt Mite until more Uncommons are written. The old mismatch where the engine could roll a Legendary Nitrogen (which the bible doesn't plan) is gone. Adding a creature to the data needs no other change: it joins its tier and the odds recompute.

**Alternatives considered:**
- "Unidentified specimen" cards for empty slots — honest, but placeholder cards in collections would need migrating later
- Nearest written creature at another tier — the card's tier wouldn't match the roll

---

### 2026-12-10 — Molecules: ranges, overflow, the reservoir Mythic

**Decision:** (#15)
1. **Molecules roll within the GDD's ranges** (Common 1–3 … Mythic 250–500), uniformly, rather than fixed amounts (Jerry's call). A slightly different reward every pull is the variable-ratio mechanic the project satirises, and the roll is shown in transparency mode.
2. **Overflow carries into the next reservoir.** Molecules are "pure progress markers"; discarding the extra would be a quiet penalty.
3. **The reservoir's guaranteed Mythic is the next pull**, takes precedence over the pity timer, and resets pity like any Mythic.

**Finding:** the GDD's "average pull ≈ 6 molecules" and "~1,600 pulls to fill" don't match its own tables. The tables give ≈7.09 a pull; with pity, ≈7.84, so the first fill takes ≈1,280 pulls (a 200-player simulation: mean 1,281, 80% between 1,199 and 1,374). Pinned in tests.

**Alternatives considered:**
- Fixed amounts per tier (the spike's 2/6/15/35/100/350) — simpler, but drops the variability the GDD specified
- Discard overflow / reset the meter to 0 as the GDD says literally — loses molecules for no design reason

**Revisit when:** playtesting says the first reservoir comes too fast or too slow; the lever is `FIRST_RESERVOIR` (10,000).

---

### 2026-12-10 — Engine rules: First Edition, Mythic family, pity

**Decision:** Three rules the GDD left open, settled while building the engine (#14):
1. **First Edition replaces Standard** in a player's first 100 pulls (Jerry's call). Holo, Shiny and Gold still roll on top. Like a real first print run: early cards carry the stamp.
2. **Every Mythic is Dopamine family**, and Dopamine is never below Mythic (card bible: both Mythics are Dopamine). Other tiers roll C/H/N/O by exact atom counts, 8 : 11 : 1 : 2.
3. **The pity pull** (after 100 pulls without Legendary+) is Legendary or Mythic at their usual 9:1 ratio, and the counter resets on any Legendary+.

**Finding:** with pity at 100, the *effective* Legendary+ rate is **≈1.57%**, not the 1.0% in the tier table, and ≈37% of Legendary+ pulls are pity pulls (exact expectation, confirmed by a seeded 100,000-pull test). This is the honest number, so transparency mode has to show it next to the base rates, or the published odds are misleading by our own ethics rules.

**Alternatives considered:**
- First Edition at its own small rate, or only on Holo/Shiny/Gold — scarcer, but no rule in the GDD supports either, and both make early pulls feel less special
- Pity guaranteeing Legendary only (never Mythic) — simpler, but gives pity pulls different odds from the rest of the table

**Revisit when:** GDD §10's open question "pity timer at 100 — too generous?" is answered by playtesting. Raising the threshold to 200 would bring the effective rate down to about 1.15%.

---

### 2026-12-09 — Svelte (SvelteKit, static) for the v0.3 app

**Decision:** Build v0.3 onward in Svelte 5 with SvelteKit and `adapter-static`, prerendered, as a fully static PWA with no server. The game engine stays plain TypeScript with no Svelte imports, so it can be tested on its own and reused by the v1.5 game layer. Closes the React vs Solid question (#5, #11).

**Context:** The tech spec defaulted to React; the v0.1 spike is plain TypeScript with no framework. The scaffold (#13) can't start until this is settled. The app is animation-heavy, has a 300KB gzipped JS budget, and has to stay maintainable by one person working sporadically.

**Alternatives considered:**
- React — what the spec assumed and what most reviewers expect, but the largest runtime of the options, and animations usually pull in another library (Framer Motion)
- Solid — small and fast, but a smaller ecosystem than either React or Svelte
- No framework — what the spike uses; fine for one screen, but the collection, badges, settings and first-run screens would mean hand-writing the component and routing layer
- Plain Svelte with Vite, no SvelteKit — slightly less to learn, but SvelteKit adds file-based routing, prerendering and a built-in service worker hook, and matches Jerry's recent projects

**Trade-offs accepted:** Svelte is less common in job listings than React. SvelteKit brings conventions (`+page.svelte`, `$lib`) that are overkill for a single screen and pay off at five. The spike's DOM code gets rewritten as components rather than reused as-is; the audio module moves over unchanged.

**Revisit when:** The bundle budget is at risk, or a needed library only exists for React.

---

### 2026-10-23 — Art never blocks play; card game goes print-and-play first

**Decision:** Playtest and release the card game with procedurally drawn molecule art first; commission artists from proven demand, on fee + royalty terms with credit on every card. See `art-plan.md`.

**Context:** Art is the main blocker: finding the right artist, paying them fairly, and rewarding them as the project succeeds. The whole project is parked behind Quest Log's development for now.

**Alternatives considered:**
- Commission all 33 creatures up front — expensive before knowing the game is fun
- Ship AI-generated art — conflicts with the sourcing decision and with fair treatment of artists

**Trade-offs accepted:** The first public version looks plainer than the final vision.

**Revisit when:** Quest Log is mature enough to work on both, or an artist relationship forms sooner.

### 2026-06-09 — Audio updated, not locked

**Decision:** Update `audio-design.md` with v0.1 prototype values and ship into v0.3 with audio as known-pending refinement, rather than blocking on full validation. Refinement backlog is documented at the top of the audio doc.

**Context:** v0.1 prototype validated the 4-act reveal structure and produced working synth parameters for all six tiers. Two outstanding validations (50-commons fatigue, fresh-ears Mythic) remain unanswered, and no recording was captured. Blocking v0.3 on these would stall the project on subjective polish that is better evaluated when audio is attached to real visuals.

**Alternatives considered:**
- Lock audio fully before v0.3 — too cautious, stalls forward motion on subjective polish
- Ignore the gaps — dishonest, would re-emerge as bigger problems at v0.8
- Restart audio design from scratch — premature, prototype is genuinely good

**Trade-offs accepted:**
- Audio may need significant rework at v0.8 polish if refinement reveals fatal issues
- No recording of v0.1 audio exists — future iterations have only synth parameters to recreate the feel from
- Outside listening sessions deferred to post-v0.3

**Revisit when:** v0.3 ships and audio is attached to real card art + reveals. Run outside listening sessions then.

---

### 2026-06-03 — Game layer added as v1.5, not v1.0

**Decision:** A Medium-weight card game ships as v1.5, after v1.0 (collection-only) is live and validated. Card-bible.md gets stats and keywords designed in now to avoid retrofitting later.

**Context:** During design refinement, the question arose whether the project is a "dopamine machine that has cards" or a "card game that uses dopamine-machine acquisition." Both are valid, but they're different products. MTG, Pokémon TCG, and Marvel Snap are *all* dopamine machines — the satire actually strengthens with a game layer, not weakens.

**Alternatives considered:**
- v1.0 ships both together — too much scope, risks shipping nothing
- Never add a game — caps the design ceiling, cards remain just images
- Light tier (War-style) — too shallow to give cards real meaning
- Heavy tier (full TCG) — eats the project

**Trade-offs accepted:**
- v1.0 stays a sticker album in some users' eyes — fine, the pull is still the centerpiece
- Card stats designed before they're used → some will be wrong, will need balancing in v1.5
- Roadmap effectively doubles in length

**Revisit when:** v1.0 ships and we see whether users actually want more depth, or are happy collecting.

---

### 2026-06-03 — Card families derive from C₈H₁₁NO₂ atoms

**Decision:** The five card families are Carbon, Hydrogen, Nitrogen, Oxygen, and Dopamine (the full molecule, Mythic only).

**Context:** Need a thematic structure for collectibles that ties to the dopamine molecule.

**Alternatives considered:**
- Generic rarity tiers without family — too flat, no completionist hook
- Brain regions / neurotransmitter pathway as families — too clinical, harder to art

**Trade-offs accepted:** Some families (Nitrogen) have far fewer atoms in the molecule, which we map to lower drop rates → some users will find N hardest to complete. Feature, not bug.

**Revisit when:** Adding expansion packs based on other neurotransmitters.

---

### 2026-06-03 — No real money, ever

**Decision:** The app will never accept payment in any form.

**Context:** Satire only works if we're outside the system we're satirizing.

**Alternatives considered:**
- Optional tip jar — still creates the framing problem
- Pay for cosmetics — diluted the joke

**Trade-offs accepted:** No revenue. Project remains hobby-scale forever.

**Revisit when:** Never.

---

_Add new entries above this line._
