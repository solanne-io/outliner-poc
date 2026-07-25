import { midiToFrequency } from './notes'

export type ToneName = 'piano' | 'sustain'

interface Voice {
  stop(when: number): void
}

/**
 * Thin wrapper over the Web Audio API. Everything is scheduled against
 * `ctx.currentTime`, so the sequencer can queue events ahead of the clock.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private volume = 0.8
  private live = new Set<Voice>()

  /** Must be called from a user gesture the first time. */
  async resume(): Promise<AudioContext> {
    if (!this.ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctor()
      const master = this.ctx.createGain()
      master.gain.value = this.volume
      const comp = this.ctx.createDynamicsCompressor()
      comp.threshold.value = -12
      comp.ratio.value = 6
      comp.attack.value = 0.004
      comp.release.value = 0.15
      master.connect(comp).connect(this.ctx.destination)
      this.master = master
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    return this.ctx
  }

  get context(): AudioContext | null {
    return this.ctx
  }

  get now(): number {
    return this.ctx ? this.ctx.currentTime : 0
  }

  setVolume(value: number) {
    this.volume = value
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02)
    }
  }

  /**
   * Schedules one note. `duration` is the sounding length in seconds;
   * the release tail extends past it.
   */
  playNote(midi: number, when: number, duration: number, tone: ToneName, velocity = 0.9): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const start = Math.max(when, ctx.currentTime)
    const freq = midiToFrequency(midi)
    const voice = tone === 'piano'
      ? this.buildPianoVoice(ctx, master, freq, start, duration, velocity)
      : this.buildSustainVoice(ctx, master, freq, start, duration, velocity)
    this.live.add(voice)
    // Drop the handle once the tail has rung out so the set can't grow forever.
    const ttl = (start - ctx.currentTime + duration + 4) * 1000
    window.setTimeout(() => this.live.delete(voice), Math.max(0, ttl))
  }

  /** Fire-and-forget audition used when the player clicks a key. */
  previewNote(midi: number, tone: ToneName, duration = 0.9): void {
    if (!this.ctx) return
    this.playNote(midi, this.ctx.currentTime + 0.005, duration, tone)
  }

  private buildPianoVoice(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    start: number,
    duration: number,
    velocity: number,
  ): Voice {
    const amp = ctx.createGain()
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.setValueAtTime(Math.min(9000, freq * 12 + 1200), start)
    tone.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 4), start + 0.8)
    amp.connect(tone).connect(dest)

    // Longer, brighter decay in the bass; short and dark up top, like a real piano.
    const tail = Math.max(0.45, Math.min(3.2, 900 / freq))
    const peak = Math.max(0.0001, velocity * 0.28)
    amp.gain.setValueAtTime(0.0001, start)
    amp.gain.exponentialRampToValueAtTime(peak, start + 0.006)
    amp.gain.exponentialRampToValueAtTime(peak * 0.32, start + 0.35)
    const end = start + duration
    amp.gain.exponentialRampToValueAtTime(0.0001, end + tail * 0.35)

    const partials: Array<[number, number]> = [
      [1, 1],
      [2, 0.42],
      [3, 0.2],
      [4, 0.1],
      [5, 0.05],
      [6, 0.025],
    ]
    const oscs: OscillatorNode[] = []
    for (const [mult, level] of partials) {
      const f = freq * mult
      if (f > 18000) continue
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      // Very slight inharmonicity keeps the stack from sounding like an organ.
      osc.frequency.setValueAtTime(f * (1 + 0.0006 * mult * mult), start)
      const g = ctx.createGain()
      g.gain.setValueAtTime(level, start)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * 0.05), start + 0.6 + 0.2 * mult)
      osc.connect(g).connect(amp)
      osc.start(start)
      osc.stop(end + tail * 0.5)
      oscs.push(osc)
    }
    return {
      stop(when: number) {
        amp.gain.cancelScheduledValues(when)
        amp.gain.setTargetAtTime(0.0001, when, 0.05)
        for (const o of oscs) o.stop(when + 0.3)
      },
    }
  }

  private buildSustainVoice(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    start: number,
    duration: number,
    velocity: number,
  ): Voice {
    const amp = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(Math.min(6000, freq * 6 + 900), start)
    filter.Q.value = 0.7
    amp.connect(filter).connect(dest)

    const peak = Math.max(0.0001, velocity * 0.22)
    const end = start + duration
    amp.gain.setValueAtTime(0.0001, start)
    amp.gain.exponentialRampToValueAtTime(peak, start + 0.045)
    amp.gain.setValueAtTime(peak, Math.max(start + 0.05, end - 0.06))
    amp.gain.exponentialRampToValueAtTime(0.0001, end + 0.12)

    // Gentle delayed vibrato — easier to match with the voice than a dead tone.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 5.1
    const lfoGain = ctx.createGain()
    lfoGain.gain.setValueAtTime(0, start)
    lfoGain.gain.linearRampToValueAtTime(freq * 0.004, start + Math.min(0.5, duration * 0.6))
    lfo.connect(lfoGain)
    lfo.start(start)
    lfo.stop(end + 0.25)

    const oscs: OscillatorNode[] = []
    const layers: Array<[OscillatorType, number, number]> = [
      ['triangle', 1, 0.9],
      ['sawtooth', 1.0015, 0.28],
      ['sine', 2, 0.16],
    ]
    for (const [type, ratio, level] of layers) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freq * ratio, start)
      lfoGain.connect(osc.frequency)
      const g = ctx.createGain()
      g.gain.value = level
      osc.connect(g).connect(amp)
      osc.start(start)
      osc.stop(end + 0.3)
      oscs.push(osc)
    }
    return {
      stop(when: number) {
        amp.gain.cancelScheduledValues(when)
        amp.gain.setTargetAtTime(0.0001, when, 0.03)
        for (const o of oscs) o.stop(when + 0.2)
        lfo.stop(when + 0.2)
      },
    }
  }

  /** Metronome click. `accent` marks beat one of the bar. */
  playClick(when: number, accent: boolean): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const start = Math.max(when, ctx.currentTime)
    const osc = ctx.createOscillator()
    osc.type = 'square'
    osc.frequency.setValueAtTime(accent ? 1860 : 1240, start)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(accent ? 0.16 : 0.08, start + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.045)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = accent ? 1860 : 1240
    bp.Q.value = 1.2
    osc.connect(g).connect(bp).connect(master)
    osc.start(start)
    osc.stop(start + 0.06)
  }

  /** Cuts every sounding voice — used when playback stops. */
  allNotesOff(): void {
    const ctx = this.ctx
    if (!ctx) return
    const when = ctx.currentTime
    for (const voice of this.live.values()) voice.stop(when)
    this.live.clear()
  }
}
