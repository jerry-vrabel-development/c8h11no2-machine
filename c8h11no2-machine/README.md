# v0.1 audio spike

A throwaway prototype that tests how a pull *sounds and feels* before any art exists. One button, a weighted roll across six tiers, and a four-act reveal (anticipation → drop → bloom → settle) made entirely with procedural sound in [Tone.js](https://tonejs.github.io/). No audio files.

The v0.3 app will be a new SvelteKit app; the audio module (`src/audio.ts`) moves into it, and this folder stays as a record of the spike. See [`docs/v0.1-audio-spike.md`](../docs/v0.1-audio-spike.md) for the spec and what it proved.

## Run

Needs Node 20 or later.

```bash
npm ci
npm run dev      # http://localhost:5173/c8h11no2-machine/
npm run build    # typecheck + static build into dist/
```

Sound starts on the first button press, because browsers only allow audio after a user gesture.

## Files

| File | What it does |
|---|---|
| `src/main.ts` | Tier table, the roll, the pull sequence, and the debug panel |
| `src/audio.ts` | All the sound: anticipation, drop, one bloom per tier, settle ticks |
| `src/style.css` | Layout and tier colors |

## Debug panel

The **DBG** button (bottom right) opens a panel to force any tier, skip the anticipation, or fix its length.

## Known limits

- The roll uses `Math.random`, not `crypto.getRandomValues`, and has no pity timer. The real engine is issue #14.
- No tests. The v0.3 app gets them (#13).
- The font loads from Google Fonts. The v0.3 app hosts it locally, so it makes no third-party requests.
