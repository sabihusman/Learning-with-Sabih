'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { ACCENT, BLUE, OK, LINE, FADE } from './vizPalette'
import { APPENDS, growthTrace } from './linkedListData'
import shared from './vizShared.module.css'
import styles from './LinkedListArrayViz.module.css'

const PLAY_MS = 520
const MODES = [
  { key: 'double', label: 'Double when full' },
  { key: 'one', label: 'Grow by one' },
]

// geometry
const VB_W = 580
const VB_H = 236
const MARGIN = 34
const PITCH = (VB_W - MARGIN * 2) / APPENDS
const CELL = PITCH - 4
const ROW_Y = 34
const BARS_TOP = 108
const BARS_BASE = 204
const SVG_MIN_WIDTH = 406

export default function DynamicArrayViz() {
  const [mode, setMode] = useState('double')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => growthTrace(mode), [mode])
  const last = frames.length - 1
  const done = step >= last
  const f = frames[step]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(last, s + 1)))

  const selectMode = (key) => {
    if (key === mode) return
    setPlaying(false)
    setStep(0)
    setMode(key)
  }

  // writes each append cost: its own value plus any values copied in a resize
  const perAppend = frames.slice(1).map((fr) => 1 + fr.copied)
  const maxBar = Math.max(...growthTrace('one').slice(1).map((fr) => 1 + fr.copied)) // same scale in both modes
  const barH = (w) => ((BARS_BASE - BARS_TOP) * w) / maxBar

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(last, s + 1)), variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: () => { setPlaying(false); setStep(0) }, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'length', value: f.length },
    { label: 'capacity', value: f.capacity },
    { label: 'values copied', value: f.copies },
    { label: 'writes per append', value: f.length === 0 ? '-' : (f.writes / f.length).toFixed(2) },
  ]

  const status = done ? `${APPENDS} appends: ${f.writes} writes in all, ${(f.writes / f.length).toFixed(2)} per append.` : f.note

  return (
    <Figure
      eyebrow="Data structures"
      title="Appending to a growing array"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Play both modes to the end and compare writes per append. With doubling, the expensive appends get rarer as the array grows, and the average never reaches 3. Growing by one makes every append after the first copy the whole array."
    >
      <div className={shared.group} role="group" aria-label="Growth rule">
        {MODES.map((m) => (
          <button key={m.key} type="button" className={shared.btn} aria-pressed={m.key === mode} onClick={() => selectMode(m.key)}>
            {m.label}
          </button>
        ))}
      </div>

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.svg} style={{ minWidth: SVG_MIN_WIDTH }} role="img" aria-label={`Array of length ${f.length} with capacity ${f.capacity}`}>
          <text x={MARGIN} y={20} className={styles.section}>ARRAY BLOCK (CAPACITY {f.capacity})</text>
          {Array.from({ length: f.capacity }, (_, i) => {
            const filled = i < f.length
            const isNew = filled && i === f.length - 1 && step > 0
            const copied = f.resized && i < f.copied
            const fill = !filled ? '#ffffff' : isNew ? OK : copied ? ACCENT : BLUE
            return (
              <g key={`s${i}`} data-slot={i} data-kind={!filled ? 'free' : isNew ? 'new' : copied ? 'copied' : 'kept'}>
                <rect x={MARGIN + i * PITCH + 2} y={ROW_Y} width={CELL} height={CELL} rx={3} fill={fill} stroke={filled ? '#ffffff' : LINE} strokeWidth={1} />
                {filled && (
                  <text x={MARGIN + i * PITCH + 2 + CELL / 2} y={ROW_Y + CELL / 2 + 4} className={styles.memText} fill="#ffffff" style={{ fill: '#ffffff' }} textAnchor="middle">{i + 1}</text>
                )}
              </g>
            )
          })}

          <text x={MARGIN} y={BARS_TOP - 10} className={styles.section}>WRITES EACH APPEND COST</text>
          <line x1={MARGIN} y1={BARS_BASE} x2={VB_W - MARGIN} y2={BARS_BASE} stroke={LINE} strokeWidth={1} />
          {perAppend.map((w, i) => {
            const shown = i < step
            const h = barH(w)
            return (
              <g key={`b${i}`} opacity={shown ? 1 : 0.18}>
                <rect x={MARGIN + i * PITCH + 4} y={BARS_BASE - h} width={CELL - 4} height={h} fill={w > 1 ? ACCENT : BLUE} />
                {shown && w > 1 && (
                  <text x={MARGIN + i * PITCH + 2 + CELL / 2} y={BARS_BASE - h - 4} className={styles.idx} textAnchor="middle">{w}</text>
                )}
              </g>
            )
          })}
          {Array.from({ length: APPENDS }, (_, i) => (
            <text key={`n${i}`} x={MARGIN + i * PITCH + 2 + CELL / 2} y={BARS_BASE + 14} className={styles.idx} textAnchor="middle" fill={FADE}>{i + 1}</text>
          ))}
        </svg>
      </div>

      <p className={shared.caption}>
        Every count is computed from the real growth rule: an append into a full array allocates a new block, copies
        each existing value, then writes the new one, and each copy and each new value counts as one write. The array
        starts with room for one value. Doubling is one common rule; real libraries grow by factors from about 1.125 to 2.
      </p>
    </Figure>
  )
}
