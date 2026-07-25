import { useEffect, useMemo, useRef } from 'react'
import { buildKeyboard, noteName } from '../lib/notes'
import './Piano.css'

interface PianoProps {
  activeMidis: ReadonlySet<number>
  melodyMidis: ReadonlySet<number>
  rootMidi: number
  showNames: boolean
  onPress: (midi: number) => void
}

export function Piano({ activeMidis, melodyMidis, rootMidi, showNames, onPress }: PianoProps) {
  const layout = useMemo(() => buildKeyboard(), [])
  const scrollRef = useRef<HTMLDivElement>(null)
  const centeredRef = useRef(false)

  // Park the view over the singing range on first paint instead of at A0.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || centeredRef.current) return
    const target = el.querySelector<HTMLElement>(`[data-midi="${rootMidi}"]`)
    if (!target) return
    el.scrollLeft = target.offsetLeft - el.clientWidth / 2 + target.offsetWidth / 2
    centeredRef.current = true
  }, [rootMidi])

  // Follow the sounding note if auto-transpose walks it off screen.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || activeMidis.size === 0) return
    const midi = Math.min(...activeMidis)
    const key = el.querySelector<HTMLElement>(`[data-midi="${midi}"]`)
    if (!key) return
    const left = key.offsetLeft
    const right = left + key.offsetWidth
    if (left < el.scrollLeft + 40 || right > el.scrollLeft + el.clientWidth - 40) {
      el.scrollTo({ left: left - el.clientWidth / 2, behavior: 'smooth' })
    }
  }, [activeMidis])

  return (
    <div className="vt-piano-scroll" ref={scrollRef}>
      <div
        className="vt-piano"
        style={{ ['--white-count' as string]: layout.whiteCount }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {layout.keys.map((key) => {
          const name = noteName(key.midi)
          const active = activeMidis.has(key.midi)
          const inMelody = melodyMidis.has(key.midi)
          const isRoot = key.midi === rootMidi
          const labelled = showNames || (!key.black && name.startsWith('C'))
          return (
            <button
              key={key.midi}
              type="button"
              data-midi={key.midi}
              aria-label={name}
              className={[
                'vt-key',
                key.black ? 'vt-key-black' : 'vt-key-white',
                active ? 'is-active' : '',
                inMelody ? 'is-in-melody' : '',
                isRoot ? 'is-root' : '',
              ].filter(Boolean).join(' ')}
              style={{ ['--white-index' as string]: key.whiteIndex }}
              onPointerDown={(e) => {
                e.preventDefault()
                onPress(key.midi)
              }}
            >
              {labelled && <span className="vt-key-label">{name}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
