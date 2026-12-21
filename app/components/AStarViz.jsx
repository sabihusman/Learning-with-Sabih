'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, FADE, ACCENT, OK, OK_BG, BLUE_BG, AMBER_BG, AMBER_STROKE, PANEL } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './AStarViz.module.css'
import { COLS, GOAL, MODES, MUD, ROWS, START, cellId, isMud, isWall, runSearch } from './astarData'

const PLAY_MS = 220
const CELL = 32
const MODE_KEYS = Object.keys(MODES)

export default function AStarViz() {
  const [mode, setMode] = useState('A*')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const run = useMemo(() => runSearch(mode), [mode])
  const total = run.frames.length - 1
  const f = run.frames[step]
  const done = step >= total
  const isPlaying = playing && !done

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(total, s + 1)))

  const onStep = () => setStep((s) => Math.min(total, s + 1))
  const reset = () => {
    setPlaying(false)
    setStep(0)
  }
  const selectMode = (m) => {
    setPlaying(false)
    setStep(0)
    setMode(m)
  }

  const onPath = new Set(done ? run.path : [])
  const fill = (id) => {
    if (isWall(id)) return INK
    if (onPath.has(id)) return OK
    if (f.current === id) return ACCENT
    if (f.closed.has(id)) return OK_BG
    if (f.open.has(id)) return BLUE_BG
    if (isMud(id)) return AMBER_BG
    return PANEL
  }
  const state = (id) => {
    if (isWall(id)) return 'wall'
    if (onPath.has(id)) return 'path'
    if (f.closed.has(id)) return 'closed'
    if (f.open.has(id)) return 'open'
    return 'unseen'
  }
  const darkText = (id) => onPath.has(id) || f.current === id

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]
  const readouts = [
    { label: 'heuristic', value: MODES[mode].rule },
    { label: 'cells expanded', value: String(f.pops) },
    { label: 'path cost', value: done ? String(run.cost) : '-' },
  ]

  const cells = []
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const id = cellId(r, c)
      const g = f.g.get(id)
      let label = ''
      if (id === START) label = 'S'
      else if (id === GOAL) label = 'G'
      else if (f.closed.has(id) && g !== undefined) label = String(g)
      cells.push(
        <g key={id} data-state={state(id)}>
          <rect x={c * CELL + 1} y={r * CELL + 1} width={CELL - 2} height={CELL - 2} rx={3} fill={fill(id)} stroke={isMud(id) ? AMBER_STROKE : FADE} strokeWidth={isMud(id) ? 1.2 : 0.6} className={styles.cell} />
          {label && (
            <text x={c * CELL + CELL / 2} y={r * CELL + CELL / 2 + 4} textAnchor="middle" className={id === START || id === GOAL ? styles.end : styles.g} fill={darkText(id) ? '#ffffff' : INK}>
              {label}
            </text>
          )}
        </g>,
      )
    }
  }

  return (
    <Figure
      eyebrow="Graphs"
      title="A* search on a grid"
      controls={controls}
      speedControl
      status={done ? `${f.note} ${f.pops} cells expanded.` : f.note}
      readouts={readouts}
      tryThis="Run Dijkstra to the end and count the cells it expands, then run A* and compare. Before you run Overestimate, predict whether it will still find the cheapest path."
    >
      <div className={shared.group}>
        <span className={shared.groupLabel}>search</span>
        {MODE_KEYS.map((m) => (
          <button key={m} type="button" className={shared.btn} aria-pressed={m === mode} onClick={() => selectMode(m)}>
            {MODES[m].label}
          </button>
        ))}
      </div>

      <svg viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`} className={styles.svg} role="img" aria-label={`Grid search with ${MODES[mode].label}`} data-testid="astar-grid">
        {cells}
      </svg>

      <p className={styles.legend}>
        <span className={styles.key} style={{ background: BLUE_BG }} /> in the queue
        <span className={styles.key} style={{ background: OK_BG }} /> expanded, labelled with g
        <span className={styles.key} style={{ background: AMBER_BG }} /> mud, costs {MUD} to enter
        <span className={styles.key} style={{ background: INK }} /> wall
        <span className={styles.key} style={{ background: OK }} /> path found
      </p>

      <p className={shared.caption}>
        Each move up, down, left or right costs 1, or {MUD} into mud. All three runs use the same queue ordered by
        f = g + h, where g is the cost so far and h is the guess at the cost left; only h changes. Every count, cost and
        path is computed by the run.
      </p>
    </Figure>
  )
}
