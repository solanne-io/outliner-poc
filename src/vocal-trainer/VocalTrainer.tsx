import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Piano } from './components/Piano'
import { StepStrip } from './components/StepStrip'
import { useSequencer } from './hooks/useSequencer'
import type { AutoTranspose, TransposeMode } from './hooks/useSequencer'
import { AudioEngine } from './lib/audio'
import type { ToneName } from './lib/audio'
import type { Cell, Grid, Subdivision } from './lib/melody'
import {
  SUBDIVISION_LABELS,
  melodyRange,
  resampleSteps,
  resizeSteps,
  soundingNoteAt,
  totalSteps,
  transposeSteps,
} from './lib/melody'
import { MIDI_MAX, MIDI_MIN, clampMidi, inRange, noteName } from './lib/notes'
import { PRESETS, presetToSteps } from './lib/presets'
import './VocalTrainer.css'

const STORAGE_KEY = 'vocal-trainer.session.v1'

const TIME_SIGNATURES: Array<{ label: string; beatsPerBar: number; beatUnit: number }> = [
  { label: '4/4', beatsPerBar: 4, beatUnit: 4 },
  { label: '3/4', beatsPerBar: 3, beatUnit: 4 },
  { label: '2/4', beatsPerBar: 2, beatUnit: 4 },
  { label: '5/4', beatsPerBar: 5, beatUnit: 4 },
  { label: '6/8', beatsPerBar: 6, beatUnit: 8 },
]

const ROOT_CHOICES = Array.from({ length: 49 }, (_, i) => 36 + i) // C2 … C6

interface SavedSession {
  bpm: number
  beatsPerBar: number
  beatUnit: number
  bars: number
  subdivision: Subdivision
  steps: Cell[]
  tone: ToneName
  metronome: boolean
  countInBars: number
  volume: number
  showNames: boolean
  root: number
  auto: AutoTranspose
}

const DEFAULT_AUTO: AutoTranspose = {
  enabled: false,
  step: 1,
  span: 12,
  mode: 'bounce',
  repeats: 1,
}

function loadSession(): Partial<SavedSession> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Partial<SavedSession>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function VocalTrainer() {
  const saved = useMemo(loadSession, [])
  const engine = useMemo(() => new AudioEngine(), [])

  const [bpm, setBpm] = useState(saved.bpm ?? 80)
  const [beatsPerBar, setBeatsPerBar] = useState(saved.beatsPerBar ?? 4)
  const [beatUnit, setBeatUnit] = useState(saved.beatUnit ?? 4)
  const [bars, setBars] = useState(saved.bars ?? 2)
  const [subdivision, setSubdivision] = useState<Subdivision>(saved.subdivision ?? 2)
  const [steps, setSteps] = useState<Cell[]>(
    () => saved.steps ?? presetToSteps(PRESETS[1], 60),
  )
  const [cursor, setCursor] = useState(0)
  const [tone, setTone] = useState<ToneName>(saved.tone ?? 'piano')
  const [metronome, setMetronome] = useState(saved.metronome ?? true)
  const [countInBars, setCountInBars] = useState(saved.countInBars ?? 1)
  const [volume, setVolume] = useState(saved.volume ?? 0.8)
  const [showNames, setShowNames] = useState(saved.showNames ?? false)
  const [root, setRoot] = useState(saved.root ?? 60)
  const [auto, setAuto] = useState<AutoTranspose>({ ...DEFAULT_AUTO, ...saved.auto })
  const [writeMode, setWriteMode] = useState(true)
  const [pressed, setPressed] = useState<number | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const pressedTimer = useRef(0)

  const grid: Grid = useMemo(
    () => ({ bars, beatsPerBar, beatUnit, subdivision }),
    [bars, beatsPerBar, beatUnit, subdivision],
  )

  const { view, playing, toggle, stop } = useSequencer(engine, {
    bpm,
    grid,
    steps,
    tone,
    metronome,
    countInBars,
    autoTranspose: auto,
  })

  useEffect(() => engine.setVolume(volume), [engine, volume])

  useEffect(() => {
    const session: SavedSession = {
      bpm, beatsPerBar, beatUnit, bars, subdivision, steps,
      tone, metronome, countInBars, volume, showNames, root, auto,
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    } catch {
      // Storage disabled or full — the session just won't persist.
    }
  }, [bpm, beatsPerBar, beatUnit, bars, subdivision, steps, tone, metronome, countInBars, volume, showNames, root, auto])

  // Keep the cursor inside the grid whenever its size changes.
  useEffect(() => {
    setCursor((c) => Math.min(c, Math.max(0, steps.length - 1)))
  }, [steps.length])

  // The floating stop button only earns its place once the transport scrolls away.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 220)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => () => window.clearTimeout(pressedTimer.current), [])

  const flashKey = useCallback((midi: number) => {
    setPressed(midi)
    window.clearTimeout(pressedTimer.current)
    pressedTimer.current = window.setTimeout(() => setPressed(null), 320)
  }, [])

  const writeCell = useCallback((cell: Cell) => {
    setSteps((prev) => {
      const next = [...prev]
      next[cursor] = cell
      return next
    })
    setCursor((c) => (c + 1) % Math.max(1, steps.length))
  }, [cursor, steps.length])

  const handleKeyPress = useCallback((midi: number) => {
    flashKey(midi)
    void engine.resume().then(() => engine.previewNote(midi, tone))
    if (writeMode) writeCell({ kind: 'note', midi })
  }, [engine, flashKey, tone, writeCell, writeMode])

  const clearCell = useCallback((index: number) => {
    setSteps((prev) => {
      const next = [...prev]
      next[index] = null
      return next
    })
  }, [])

  /** Moving the starting note carries the whole exercise into the new key. */
  const changeRoot = useCallback((next: number) => {
    const delta = next - root
    setRoot(next)
    if (delta === 0) return
    setSteps((prev) => {
      const span = melodyRange(prev)
      if (!span) return prev
      if (span.low + delta < MIDI_MIN || span.high + delta > MIDI_MAX) return prev
      return transposeSteps(prev, delta)
    })
  }, [root])

  const applyPreset = useCallback((id: string) => {
    const preset = PRESETS.find((p) => p.id === id)
    if (!preset) return
    setBars(preset.bars)
    setBeatsPerBar(preset.beatsPerBar)
    setBeatUnit(preset.beatUnit)
    setSubdivision(preset.subdivision)
    setSteps(presetToSteps(preset, root))
    setCursor(0)
  }, [root])

  const changeBars = useCallback((value: number) => {
    const next = Math.min(8, Math.max(1, value))
    setBars(next)
    setSteps((prev) => resizeSteps(prev, next * beatsPerBar * subdivision))
  }, [beatsPerBar, subdivision])

  const changeTimeSignature = useCallback((label: string) => {
    const sig = TIME_SIGNATURES.find((s) => s.label === label)
    if (!sig) return
    setBeatsPerBar(sig.beatsPerBar)
    setBeatUnit(sig.beatUnit)
    setSteps((prev) => resizeSteps(prev, bars * sig.beatsPerBar * subdivision))
  }, [bars, subdivision])

  const changeSubdivision = useCallback((value: Subdivision) => {
    setSteps((prev) => resampleSteps(prev, subdivision, value, bars * beatsPerBar * value))
    setSubdivision(value)
  }, [bars, beatsPerBar, subdivision])

  const shiftMelody = useCallback((semitones: number) => {
    setSteps((prev) => transposeSteps(prev, semitones))
  }, [])

  // Space toggles transport; the edit keys act on the cursor.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
        return
      }
      if (playing) return
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); writeCell(null) }
      else if (e.key === 'h' || e.key === 'H') { e.preventDefault(); writeCell({ kind: 'hold' }) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setCursor((c) => Math.min(steps.length - 1, c + 1)) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)) }
      else if (e.key === 'Backspace') {
        e.preventDefault()
        setCursor((c) => {
          const previous = Math.max(0, c - 1)
          clearCell(previous)
          return previous
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clearCell, playing, steps.length, toggle, writeCell])

  const activeMidis = useMemo(() => {
    const set = new Set<number>()
    if (view.step >= 0) {
      const midi = soundingNoteAt(steps, view.step)
      if (midi !== null && inRange(midi + view.transpose)) set.add(midi + view.transpose)
    }
    if (pressed !== null) set.add(pressed)
    return set
  }, [pressed, steps, view.step, view.transpose])

  const melodyMidis = useMemo(() => {
    const set = new Set<number>()
    for (const cell of steps) {
      if (cell?.kind === 'note' && inRange(cell.midi + view.transpose)) {
        set.add(cell.midi + view.transpose)
      }
    }
    return set
  }, [steps, view.transpose])

  const range = useMemo(() => melodyRange(steps), [steps])
  const noteCount = useMemo(
    () => steps.filter((cell) => cell?.kind === 'note').length,
    [steps],
  )
  const loopSeconds = (totalSteps(grid) * (60 / bpm) * (4 / beatUnit)) / subdivision
  const outOfRange = useMemo(() => {
    if (!range) return false
    const reach = auto.enabled ? (auto.mode === 'down' ? -auto.span : auto.span) : 0
    return !inRange(range.low + Math.min(0, reach)) || !inRange(range.high + Math.max(0, reach))
  }, [auto, range])

  const currentKeyLabel = view.transpose === 0
    ? 'start key'
    : `${view.transpose > 0 ? '+' : ''}${view.transpose} st`

  return (
    <div className="vt-app">
      <header className="vt-header">
        <div className="vt-brand">
          <h1>Vocal Trainer</h1>
          <p>88-key reference · loop a melody · move it through your range</p>
        </div>
        <div className="vt-transport">
          <button
            type="button"
            className={`vt-play ${playing ? 'is-playing' : ''}`}
            onClick={toggle}
          >
            {playing ? '■ Stop' : '▶ Play'}
          </button>
          <div className="vt-tempo">
            <label htmlFor="vt-bpm">Tempo</label>
            <div className="vt-tempo-row">
              <button type="button" className="vt-step-btn" onClick={() => setBpm((b) => Math.max(30, b - 1))} aria-label="Slower">−</button>
              <input
                id="vt-bpm"
                type="range"
                min={30}
                max={208}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
              />
              <button type="button" className="vt-step-btn" onClick={() => setBpm((b) => Math.min(208, b + 1))} aria-label="Faster">+</button>
              <span className="vt-bpm-value">{bpm}<small>BPM</small></span>
            </div>
          </div>
        </div>
      </header>

      <div className="vt-status" role="status">
        {playing ? (
          view.countInBeat > 0 ? (
            <span className="vt-status-live">Count-in… {view.countInBeat}</span>
          ) : (
            <span className="vt-status-live">
              Repeat {view.loops + 1} · {currentKeyLabel}
              {view.transpose !== 0 && range ? ` · starts on ${noteName(range.low + view.transpose)}` : ''}
            </span>
          )
        ) : (
          <span>
            {noteCount} notes · {bars} bar{bars === 1 ? '' : 's'} of {beatsPerBar}/{beatUnit} ·{' '}
            {loopSeconds.toFixed(1)}s per repeat
            {range ? ` · range ${noteName(range.low)}–${noteName(range.high)}` : ''}
          </span>
        )}
        {outOfRange && (
          <span className="vt-warn">Transpose range runs past the keyboard — notes outside 88 keys are skipped.</span>
        )}
      </div>

      <div className="vt-panels">
        <section className="vt-panel">
          <h2>Exercise</h2>
          <label className="vt-field">
            <span>Preset</span>
            <select defaultValue="" onChange={(e) => { applyPreset(e.target.value); e.target.value = '' }}>
              <option value="" disabled>Load a warm-up…</option>
              {PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.name} — {preset.detail}</option>
              ))}
            </select>
          </label>
          <label className="vt-field">
            <span>Starting note</span>
            <select value={root} onChange={(e) => changeRoot(Number(e.target.value))}>
              {ROOT_CHOICES.map((midi) => (
                <option key={midi} value={midi}>{noteName(midi)}</option>
              ))}
            </select>
          </label>
          <label className="vt-field">
            <span>Time signature</span>
            <select value={`${beatsPerBar}/${beatUnit}`} onChange={(e) => changeTimeSignature(e.target.value)}>
              {TIME_SIGNATURES.map((sig) => (
                <option key={sig.label} value={sig.label}>{sig.label}</option>
              ))}
            </select>
          </label>
          <label className="vt-field">
            <span>Bars</span>
            <div className="vt-inline">
              <button type="button" className="vt-step-btn" onClick={() => changeBars(bars - 1)} aria-label="Fewer bars">−</button>
              <strong className="vt-inline-value">{bars}</strong>
              <button type="button" className="vt-step-btn" onClick={() => changeBars(bars + 1)} aria-label="More bars">+</button>
            </div>
          </label>
          <label className="vt-field">
            <span>Grid</span>
            <select value={subdivision} onChange={(e) => changeSubdivision(Number(e.target.value) as Subdivision)}>
              {([1, 2, 3, 4] as Subdivision[]).map((value) => (
                <option key={value} value={value}>{SUBDIVISION_LABELS[value]}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="vt-panel">
          <h2>Move through your range</h2>
          <label className="vt-check">
            <input
              type="checkbox"
              checked={auto.enabled}
              onChange={(e) => setAuto({ ...auto, enabled: e.target.checked })}
            />
            <span>Transpose automatically each repeat</span>
          </label>
          <label className="vt-field">
            <span>Direction</span>
            <select
              value={auto.mode}
              disabled={!auto.enabled}
              onChange={(e) => setAuto({ ...auto, mode: e.target.value as TransposeMode })}
            >
              <option value="bounce">Up then back down</option>
              <option value="up">Up, then restart</option>
              <option value="down">Down, then restart</option>
            </select>
          </label>
          <label className="vt-field">
            <span>Step size</span>
            <select
              value={auto.step}
              disabled={!auto.enabled}
              onChange={(e) => setAuto({ ...auto, step: Number(e.target.value) })}
            >
              <option value={1}>1 semitone</option>
              <option value={2}>2 semitones (whole step)</option>
              <option value={3}>3 semitones</option>
            </select>
          </label>
          <label className="vt-field">
            <span>Travel {auto.span} semitones</span>
            <input
              type="range"
              min={1}
              max={24}
              value={auto.span}
              disabled={!auto.enabled}
              onChange={(e) => setAuto({ ...auto, span: Number(e.target.value) })}
            />
          </label>
          <label className="vt-field">
            <span>Repeats per key</span>
            <select
              value={auto.repeats}
              disabled={!auto.enabled}
              onChange={(e) => setAuto({ ...auto, repeats: Number(e.target.value) })}
            >
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </section>

        <section className="vt-panel">
          <h2>Sound</h2>
          <label className="vt-field">
            <span>Tone</span>
            <select value={tone} onChange={(e) => setTone(e.target.value as ToneName)}>
              <option value="piano">Piano</option>
              <option value="sustain">Sustained (easier to match)</option>
            </select>
          </label>
          <label className="vt-check">
            <input type="checkbox" checked={metronome} onChange={(e) => setMetronome(e.target.checked)} />
            <span>Metronome click</span>
          </label>
          <label className="vt-field">
            <span>Count-in</span>
            <select value={countInBars} onChange={(e) => setCountInBars(Number(e.target.value))}>
              <option value={0}>None</option>
              <option value={1}>1 bar</option>
              <option value={2}>2 bars</option>
            </select>
          </label>
          <label className="vt-field">
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </label>
          <label className="vt-check">
            <input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} />
            <span>Note names on every key</span>
          </label>
        </section>
      </div>

      <section className="vt-melody">
        <div className="vt-melody-head">
          <h2>Melody</h2>
          <div className="vt-melody-tools">
            <div className="vt-toggle">
              <button
                type="button"
                className={writeMode ? 'is-on' : ''}
                onClick={() => setWriteMode(true)}
              >
                Write
              </button>
              <button
                type="button"
                className={!writeMode ? 'is-on' : ''}
                onClick={() => setWriteMode(false)}
              >
                Try out
              </button>
            </div>
            <button type="button" onClick={() => writeCell(null)}>Rest</button>
            <button type="button" onClick={() => writeCell({ kind: 'hold' })}>Hold</button>
            <button type="button" onClick={() => shiftMelody(-1)}>−1 st</button>
            <button type="button" onClick={() => shiftMelody(1)}>+1 st</button>
            <button type="button" onClick={() => shiftMelody(-12)}>−8ve</button>
            <button type="button" onClick={() => shiftMelody(12)}>+8ve</button>
            <button
              type="button"
              className="vt-danger"
              onClick={() => { setSteps(resizeSteps([], totalSteps(grid))); setCursor(0) }}
            >
              Clear
            </button>
          </div>
        </div>
        <p className="vt-hint">
          {writeMode
            ? 'Click a piano key to drop the note at the highlighted slot — it steps forward on its own. Hold extends the note before it; right-click a slot to erase.'
            : 'Keys just sound — the melody stays as it is. Switch back to Write to edit.'}
        </p>
        <StepStrip
          steps={steps}
          grid={grid}
          cursor={cursor}
          playhead={view.step}
          transpose={view.transpose}
          onSelect={setCursor}
          onClear={clearCell}
        />
      </section>

      <section className="vt-keyboard">
        <Piano
          activeMidis={activeMidis}
          melodyMidis={melodyMidis}
          rootMidi={clampMidi(root)}
          showNames={showNames}
          onPress={handleKeyPress}
        />
        <p className="vt-hint vt-hint-center">
          A0–C8 · Space plays and stops · R rest · H hold · ←/→ move slot · Backspace erase
        </p>
      </section>

      {playing && scrolled && (
        <button type="button" className="vt-floating-stop" onClick={stop}>
          ■ Stop
        </button>
      )}

      <footer className="vt-footer">
        Range {noteName(MIDI_MIN)}–{noteName(MIDI_MAX)} · your settings and melody stay in this browser.
      </footer>
    </div>
  )
}
