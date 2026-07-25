# Vocal Trainer

A browser-based vocal warm-up tool: a full 88-key piano, a melody you set yourself, and a loop
that can walk that melody up and down through your range one semitone at a time.

No samples, no audio libraries, no network calls — the piano is synthesised with the Web Audio
API and everything runs locally.

```bash
npm install
npm run dev     # http://localhost:5173
```

## What it does

**88-key keyboard (A0–C8)** — click any key to hear it. Keys light up as the melody plays, and
the view follows the melody if auto-transpose walks it off screen.

**Set a melody.** In *Write* mode, clicking a key drops that note into the highlighted slot and
steps forward, so you can enter a phrase as fast as you can click it. `Rest` leaves a gap, `Hold`
extends the previous note across another slot. Click any slot to move the cursor; right-click to
erase. Switch to *Try out* to audition keys without editing.

**Tempo, metre and length.** Tempo 30–208 BPM, 4/4 out of the box plus 3/4, 2/4, 5/4 and 6/8,
1–8 bars, and a grid of quarters, eighths, triplets or sixteenths. Changing the grid re-places the
melody in musical time rather than in slots, so eighths → sixteenths keeps the phrase intact.

**Loop and transpose.** The melody repeats indefinitely. Turn on auto-transpose and each repeat
moves by 1–3 semitones — up and back down, up-and-restart, or down-and-restart — over a span you
choose, with 1–4 repeats per key. This is the part that makes it a warm-up rather than a metronome:
set a five-tone scale, hit play, and sing along as it climbs.

**Sound.** Piano tone (struck, decaying) or a sustained tone with gentle vibrato, which is easier
to match with your voice. Metronome click with an accent on beat one, and a 0/1/2-bar count-in.

**Presets** for eight standard exercises: sustained tone, five-tone scale, descending five-tone,
major triad, octave arpeggio, octave slide, major scale up-and-down, and minor-third call. They
load at whatever starting note you pick; changing the starting note afterwards moves the whole
exercise into the new key.

Settings and the current melody are saved to `localStorage`.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / stop |
| `R` | Rest at cursor |
| `H` | Hold at cursor |
| `←` `→` | Move cursor |
| `Backspace` | Erase previous slot |

## How it works

```
src/vocal-trainer/
├── VocalTrainer.tsx        # app state, controls, layout
├── components/
│   ├── Piano.tsx           # 88-key layout, highlighting, auto-scroll
│   └── StepStrip.tsx       # bar-by-bar melody grid
├── hooks/
│   └── useSequencer.ts     # lookahead scheduler, looping, auto-transpose
└── lib/
    ├── audio.ts            # Web Audio voices and metronome
    ├── melody.ts           # grid model, note runs, resampling
    ├── notes.ts            # MIDI ↔ name ↔ frequency, keyboard layout
    └── presets.ts          # warm-up patterns
```

Timing does not depend on React. `useSequencer` wakes every 25 ms and queues audio events up to
120 ms ahead against `AudioContext.currentTime`, so the beat stays solid regardless of render
work; a separate `requestAnimationFrame` loop drains a display queue to move the playhead in sync
with what you actually hear. Changing tempo, tone or auto-transpose settings takes effect on the
next scheduled slot without restarting the loop.

The melody is a flat array of slots — a struck note, a hold, or a rest — which keeps editing,
resizing and re-gridding simple, while `noteRuns()` collapses it into notes-with-duration for
playback.

Piano notes are built from six sine partials with per-partial decay, slight inharmonicity, and a
decay time that scales with pitch (long and bright in the bass, short up top). The sustained tone
layers a triangle, a detuned saw and an octave sine under a delayed vibrato LFO.

## Tech

React 19 · TypeScript · Vite · Web Audio API. No runtime dependencies beyond React.

```bash
npm run build    # type-check + production build to dist/
npm run lint
```

## Note on this repo

This repository previously held an outliner prototype. Those components still live under
`src/components` and `src/hooks/useOutliner.ts`; `src/App.tsx` now renders the vocal trainer.

---

Created with 🤖 [Claude Code](https://claude.ai/code)
