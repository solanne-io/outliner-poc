import { useCallback, useEffect, useRef, useState } from 'react'
import type { AudioEngine, ToneName } from '../lib/audio'
import type { Cell, Grid } from '../lib/melody'
import { runLengthAt, stepDuration, totalSteps } from '../lib/melody'
import { inRange } from '../lib/notes'

/** How often the scheduler wakes up, and how far ahead of the clock it queues. */
const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD_S = 0.12

export type TransposeMode = 'up' | 'down' | 'bounce'

export interface AutoTranspose {
  enabled: boolean
  /** Semitones added per repeat. */
  step: number
  /** Furthest distance from the starting key before wrapping or turning around. */
  span: number
  mode: TransposeMode
  /** Repeats to play at each key before moving. */
  repeats: number
}

export interface SequencerConfig {
  bpm: number
  grid: Grid
  steps: Cell[]
  tone: ToneName
  metronome: boolean
  countInBars: number
  autoTranspose: AutoTranspose
}

export interface SequencerView {
  playing: boolean
  /** Slot currently sounding, or -1 when stopped/counting in. */
  step: number
  /** Beat number during the count-in, or 0 when not counting in. */
  countInBeat: number
  transpose: number
  loops: number
}

interface QueueItem {
  time: number
  step: number
  countInBeat: number
  transpose: number
  loops: number
}

interface RunState {
  phase: 'countin' | 'play'
  step: number
  nextTime: number
  transpose: number
  direction: 1 | -1
  loops: number
  repeatsAtKey: number
}

const IDLE: SequencerView = { playing: false, step: -1, countInBeat: 0, transpose: 0, loops: 0 }

export function useSequencer(engine: AudioEngine, config: SequencerConfig) {
  const configRef = useRef(config)
  configRef.current = config

  const [view, setView] = useState<SequencerView>(IDLE)
  const [playing, setPlaying] = useState(false)
  const runRef = useRef<RunState>({
    phase: 'play',
    step: 0,
    nextTime: 0,
    transpose: 0,
    direction: 1,
    loops: 0,
    repeatsAtKey: 0,
  })
  const queueRef = useRef<QueueItem[]>([])

  const advanceKey = useCallback(() => {
    const run = runRef.current
    const { autoTranspose: at } = configRef.current
    run.loops += 1
    if (!at.enabled) return
    run.repeatsAtKey += 1
    if (run.repeatsAtKey < Math.max(1, at.repeats)) return
    run.repeatsAtKey = 0

    const size = Math.max(1, at.step)
    const span = Math.max(size, at.span)
    if (at.mode === 'up') {
      const next = run.transpose + size
      run.transpose = next > span ? 0 : next
    } else if (at.mode === 'down') {
      const next = run.transpose - size
      run.transpose = next < -span ? 0 : next
    } else {
      let next = run.transpose + run.direction * size
      if (next > span) {
        run.direction = -1
        next = run.transpose - size
      } else if (next < 0) {
        run.direction = 1
        next = run.transpose + size
      }
      run.transpose = Math.min(span, Math.max(0, next))
    }
  }, [])

  const scheduleSlot = useCallback(() => {
    const cfg = configRef.current
    const run = runRef.current
    const { grid, steps } = cfg
    const time = run.nextTime
    const dur = stepDuration(cfg.bpm, grid)
    const onBeat = run.step % grid.subdivision === 0
    const beatIndex = Math.floor(run.step / grid.subdivision)

    if (run.phase === 'countin') {
      if (onBeat) engine.playClick(time, beatIndex % grid.beatsPerBar === 0)
      queueRef.current.push({
        time,
        step: -1,
        countInBeat: (beatIndex % grid.beatsPerBar) + 1,
        transpose: run.transpose,
        loops: 0,
      })
    } else {
      if (cfg.metronome && onBeat) engine.playClick(time, beatIndex % grid.beatsPerBar === 0)
      const cell = steps[run.step]
      if (cell?.kind === 'note') {
        const midi = cell.midi + run.transpose
        if (inRange(midi)) {
          const slots = runLengthAt(steps, run.step)
          const sounding = cfg.tone === 'piano'
            ? slots * dur
            : Math.max(0.05, slots * dur - Math.min(0.04, dur * 0.12))
          engine.playNote(midi, time, sounding, cfg.tone)
        }
      }
      queueRef.current.push({
        time,
        step: run.step,
        countInBeat: 0,
        transpose: run.transpose,
        loops: run.loops,
      })
    }

    run.nextTime += dur
    run.step += 1
    if (run.phase === 'countin') {
      const countInSteps = cfg.countInBars * grid.beatsPerBar * grid.subdivision
      if (run.step >= countInSteps) {
        run.phase = 'play'
        run.step = 0
      }
    } else if (run.step >= Math.max(1, totalSteps(grid))) {
      run.step = 0
      advanceKey()
    }
  }, [advanceKey, engine])

  // Scheduler: queue audio well ahead of the clock so timing never depends on React.
  useEffect(() => {
    if (!playing) return
    const tick = () => {
      const ctx = engine.context
      if (!ctx) return
      let guard = 0
      while (runRef.current.nextTime < ctx.currentTime + SCHEDULE_AHEAD_S && guard++ < 256) {
        scheduleSlot()
      }
    }
    tick()
    const id = window.setInterval(tick, LOOKAHEAD_MS)
    return () => window.clearInterval(id)
  }, [playing, engine, scheduleSlot])

  // Display: drain the queue as the audio clock reaches each scheduled slot.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const draw = () => {
      const ctx = engine.context
      if (ctx) {
        const queue = queueRef.current
        let latest: QueueItem | undefined
        while (queue.length && queue[0].time <= ctx.currentTime) latest = queue.shift()
        if (latest) {
          setView({
            playing: true,
            step: latest.step,
            countInBeat: latest.countInBeat,
            transpose: latest.transpose,
            loops: latest.loops,
          })
        }
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [playing, engine])

  const stop = useCallback(() => {
    setPlaying(false)
    queueRef.current = []
    engine.allNotesOff()
    setView(IDLE)
  }, [engine])

  const start = useCallback(async () => {
    const cfg = configRef.current
    const ctx = await engine.resume()
    queueRef.current = []
    runRef.current = {
      phase: cfg.countInBars > 0 ? 'countin' : 'play',
      step: 0,
      nextTime: ctx.currentTime + 0.1,
      transpose: 0,
      direction: 1,
      loops: 0,
      repeatsAtKey: 0,
    }
    setView({ playing: true, step: -1, countInBeat: 0, transpose: 0, loops: 0 })
    setPlaying(true)
  }, [engine])

  const toggle = useCallback(() => {
    if (playing) stop()
    else void start()
  }, [playing, start, stop])

  useEffect(() => () => engine.allNotesOff(), [engine])

  return { view, playing, start, stop, toggle }
}
