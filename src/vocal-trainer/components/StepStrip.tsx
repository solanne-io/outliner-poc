import type { Cell, Grid } from '../lib/melody'
import { noteName } from '../lib/notes'
import './StepStrip.css'

interface StepStripProps {
  steps: Cell[]
  grid: Grid
  cursor: number
  playhead: number
  /** Semitones currently applied by auto-transpose, for the displayed names. */
  transpose: number
  onSelect: (index: number) => void
  onClear: (index: number) => void
}

export function StepStrip({
  steps,
  grid,
  cursor,
  playhead,
  transpose,
  onSelect,
  onClear,
}: StepStripProps) {
  const perBar = grid.beatsPerBar * grid.subdivision
  const bars = Array.from({ length: grid.bars }, (_, bar) => bar)

  return (
    <div className="vt-strip">
      {bars.map((bar) => (
        <div className="vt-bar" key={bar}>
          <div className="vt-bar-number">{bar + 1}</div>
          <div className="vt-bar-cells">
            {Array.from({ length: perBar }, (_, offset) => {
              const index = bar * perBar + offset
              const cell = steps[index] ?? null
              const isBeat = offset % grid.subdivision === 0
              const beat = Math.floor(offset / grid.subdivision) + 1
              const label =
                cell?.kind === 'note'
                  ? noteName(cell.midi + transpose)
                  : cell?.kind === 'hold'
                    ? '─'
                    : ''
              return (
                <button
                  type="button"
                  key={index}
                  className={[
                    'vt-cell',
                    isBeat ? 'is-beat' : '',
                    cell?.kind === 'note' ? 'is-note' : '',
                    cell?.kind === 'hold' ? 'is-hold' : '',
                    index === cursor ? 'is-cursor' : '',
                    index === playhead ? 'is-playing' : '',
                  ].filter(Boolean).join(' ')}
                  title={`Bar ${bar + 1}, beat ${beat}`}
                  onClick={() => onSelect(index)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    onClear(index)
                  }}
                >
                  <span className="vt-cell-label">{label}</span>
                  {isBeat && <span className="vt-cell-beat">{beat}</span>}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
