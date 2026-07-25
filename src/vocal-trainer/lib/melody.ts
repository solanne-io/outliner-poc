import { MIDI_MAX, MIDI_MIN } from './notes'

/** One grid slot: a struck note, a continuation of the previous note, or a rest. */
export type Cell = { kind: 'note'; midi: number } | { kind: 'hold' } | null

export type Subdivision = 1 | 2 | 3 | 4

export const SUBDIVISION_LABELS: Record<Subdivision, string> = {
  1: 'Quarter notes',
  2: 'Eighth notes',
  3: 'Triplets',
  4: 'Sixteenths',
}

export interface Grid {
  bars: number
  beatsPerBar: number
  beatUnit: number
  subdivision: Subdivision
}

export function totalSteps(grid: Grid): number {
  return grid.bars * grid.beatsPerBar * grid.subdivision
}

/** Seconds per grid slot. `beatUnit` keeps 6/8 honest: the beat is an eighth. */
export function stepDuration(bpm: number, grid: Grid): number {
  const beatSeconds = (60 / bpm) * (4 / grid.beatUnit)
  return beatSeconds / grid.subdivision
}

export function emptySteps(length: number): Cell[] {
  return new Array<Cell>(length).fill(null)
}

export function resizeSteps(steps: Cell[], length: number): Cell[] {
  if (steps.length === length) return steps
  const next = emptySteps(length)
  for (let i = 0; i < Math.min(length, steps.length); i++) next[i] = steps[i]
  // A leading 'hold' left behind by a truncated note has nothing to continue.
  if (next[0]?.kind === 'hold') next[0] = null
  return next
}

export interface NoteRun {
  index: number
  midi: number
  /** Length in grid slots, including the trailing holds. */
  length: number
}

/** Collapses the slot array into struck notes plus their held length. */
export function noteRuns(steps: Cell[]): NoteRun[] {
  const runs: NoteRun[] = []
  for (let i = 0; i < steps.length; i++) {
    const cell = steps[i]
    if (cell?.kind !== 'note') continue
    let length = 1
    while (i + length < steps.length && steps[i + length]?.kind === 'hold') length++
    runs.push({ index: i, midi: cell.midi, length })
    i += length - 1
  }
  return runs
}

/** Length in slots of the note sounding at `index`, measured from its onset. */
export function runLengthAt(steps: Cell[], index: number): number {
  let length = 1
  while (index + length < steps.length && steps[index + length]?.kind === 'hold') length++
  return length
}

/** The note actually sounding at `index`, whether struck here or held over. */
export function soundingNoteAt(steps: Cell[], index: number): number | null {
  for (let i = index; i >= 0; i--) {
    const cell = steps[i]
    if (!cell) return null
    if (cell.kind === 'note') return cell.midi
  }
  return null
}

/**
 * Re-places a melody on a finer or coarser grid, keeping each note's position
 * and length in musical time rather than in slots.
 */
export function resampleSteps(
  steps: Cell[],
  from: Subdivision,
  to: Subdivision,
  length: number,
): Cell[] {
  if (from === to) return resizeSteps(steps, length)
  const next = emptySteps(length)
  for (const run of noteRuns(steps)) {
    const start = Math.round((run.index / from) * to)
    const span = Math.max(1, Math.round((run.length / from) * to))
    if (start >= length) continue
    next[start] = { kind: 'note', midi: run.midi }
    for (let i = 1; i < span && start + i < length; i++) next[start + i] = { kind: 'hold' }
  }
  return next
}

export function transposeSteps(steps: Cell[], semitones: number): Cell[] {
  return steps.map((cell) => {
    if (cell?.kind !== 'note') return cell
    const midi = cell.midi + semitones
    return midi >= MIDI_MIN && midi <= MIDI_MAX ? { kind: 'note' as const, midi } : cell
  })
}

export function melodyRange(steps: Cell[]): { low: number; high: number } | null {
  let low = Infinity
  let high = -Infinity
  for (const cell of steps) {
    if (cell?.kind !== 'note') continue
    low = Math.min(low, cell.midi)
    high = Math.max(high, cell.midi)
  }
  return low === Infinity ? null : { low, high }
}
