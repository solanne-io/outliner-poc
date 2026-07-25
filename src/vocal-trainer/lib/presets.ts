import type { Cell, Subdivision } from './melody'
import { emptySteps } from './melody'
import { MIDI_MAX, MIDI_MIN } from './notes'

/** `number` is a semitone offset from the root, 'h' holds, null rests. */
export type PatternSlot = number | 'h' | null

export interface Preset {
  id: string
  name: string
  detail: string
  bars: number
  beatsPerBar: number
  beatUnit: number
  subdivision: Subdivision
  pattern: PatternSlot[]
}

const h = 'h' as const
const _ = null

export const PRESETS: Preset[] = [
  {
    id: 'sustain',
    name: 'Sustained tone',
    detail: 'One long note — breath support and steady tone',
    bars: 2,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 1,
    pattern: [0, h, h, h, h, h, h, h],
  },
  {
    id: 'five-tone',
    name: 'Five-tone scale',
    detail: '1-2-3-4-5-4-3-2-1 — the classic warm-up',
    bars: 2,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 2,
    pattern: [0, 2, 4, 5, 7, 5, 4, 2, 0, h, h, h, _, _, _, _],
  },
  {
    id: 'descending-five',
    name: 'Descending five-tone',
    detail: '5-4-3-2-1 — releases tension, good for beginners',
    bars: 1,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 2,
    pattern: [7, 5, 4, 2, 0, h, h, h],
  },
  {
    id: 'triad',
    name: 'Major triad',
    detail: '1-3-5-3-1 — interval accuracy',
    bars: 2,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 1,
    pattern: [0, 4, 7, 4, 0, h, h, h],
  },
  {
    id: 'octave-arpeggio',
    name: 'Octave arpeggio',
    detail: '1-3-5-8-5-3-1 — range and register blending',
    bars: 2,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 2,
    pattern: [0, 4, 7, 12, 7, 4, 0, h, h, h, h, h, _, _, _, _],
  },
  {
    id: 'octave-slide',
    name: 'Octave slide',
    detail: '1-8-1 — passaggio and register transitions',
    bars: 2,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 1,
    pattern: [0, h, 12, h, 0, h, h, h],
  },
  {
    id: 'scale',
    name: 'Major scale up & down',
    detail: 'Full octave, nine tones each way',
    bars: 2,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 2,
    pattern: [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0, h],
  },
  {
    id: 'minor-third',
    name: 'Minor third call',
    detail: '1-b3-1 — light, speech-level onset',
    bars: 1,
    beatsPerBar: 4,
    beatUnit: 4,
    subdivision: 1,
    pattern: [0, 3, 0, h],
  },
]

/** Renders a preset's relative pattern into absolute grid slots. */
export function presetToSteps(preset: Preset, root: number): Cell[] {
  const length = preset.bars * preset.beatsPerBar * preset.subdivision
  const steps = emptySteps(length)
  for (let i = 0; i < Math.min(length, preset.pattern.length); i++) {
    const slot = preset.pattern[i]
    if (slot === null) continue
    if (slot === 'h') {
      steps[i] = { kind: 'hold' }
      continue
    }
    const midi = root + slot
    steps[i] = midi >= MIDI_MIN && midi <= MIDI_MAX ? { kind: 'note', midi } : null
  }
  return steps
}

/** Highest offset a preset reaches, so the root picker can stay in range. */
export function presetSpan(preset: Preset): number {
  let max = 0
  let min = 0
  for (const slot of preset.pattern) {
    if (typeof slot !== 'number') continue
    max = Math.max(max, slot)
    min = Math.min(min, slot)
  }
  return Math.max(Math.abs(max), Math.abs(min))
}
