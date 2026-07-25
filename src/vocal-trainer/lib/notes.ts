/** Lowest key on an 88-key piano: A0. */
export const MIDI_MIN = 21
/** Highest key on an 88-key piano: C8. */
export const MIDI_MAX = 108

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10])

export function isBlackKey(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12)
}

export function noteName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return `${SHARP_NAMES[pc]}${octave}`
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function clampMidi(midi: number): number {
  return Math.min(MIDI_MAX, Math.max(MIDI_MIN, midi))
}

export function inRange(midi: number): boolean {
  return midi >= MIDI_MIN && midi <= MIDI_MAX
}

export interface PianoKey {
  midi: number
  black: boolean
  /** Number of white keys that come before this key. Drives horizontal layout. */
  whiteIndex: number
}

export interface KeyboardLayout {
  keys: PianoKey[]
  whiteCount: number
}

/** Builds the 88-key layout, tagging each key with its position in white-key units. */
export function buildKeyboard(low = MIDI_MIN, high = MIDI_MAX): KeyboardLayout {
  const keys: PianoKey[] = []
  let whiteIndex = 0
  for (let midi = low; midi <= high; midi++) {
    const black = isBlackKey(midi)
    keys.push({ midi, black, whiteIndex })
    if (!black) whiteIndex++
  }
  return { keys, whiteCount: whiteIndex }
}

/** Semitone offset from the root, rendered as a scale-degree-ish label. */
export function intervalLabel(semitones: number): string {
  const names = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']
  const octaves = Math.floor(semitones / 12)
  const pc = ((semitones % 12) + 12) % 12
  const base = names[pc]
  if (octaves === 0) return base
  if (pc === 0) return octaves > 0 ? `8${octaves > 1 ? `va×${octaves}` : ''}` : base
  return `${base}${octaves > 0 ? '+' : '-'}`
}
