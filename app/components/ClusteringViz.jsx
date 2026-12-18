'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import {
  BAD_POINTS, BAD_START, BEST_BAD, POINTS, RINGS, RING_GROUPING, RING_START, START,
  run, stateInertia,
} from './clusteringData'
import { AMBER, BLUE, FADE, MONO, RULE } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './ClusteringViz.module.css'

const MODES = {
  groups: {
    label: 'two groups',
    points: POINTS,
    start: START,
    domain: [-1, 11],
    ticks: [0, 2, 4, 6, 8, 10],
  },
  bad: {
    label: 'bad start',
    points: BAD_POINTS,
    start: BAD_START,
    domain: [-1, 9],
    ticks: [0, 2, 4, 6, 8],
  },
  rings: {
    label: 'rings',
    points: RINGS,
    start: RING_START,
    domain: [-4, 4],
    ticks: [-3, 0, 3],
  },
}

const SIZE = 320
const PAD = { left: 28, right: 8, top: 8, bottom: 22 }
const W = PAD.left + SIZE + PAD.right
const H = PAD.top + SIZE + PAD.bottom
const COLOURS = [BLUE, AMBER]
const one = (v) => v.toFixed(1)

export default function ClusteringViz() {
  const [mode, setMode] = useState('groups')
  const [step, setStep] = useState(0)
  const cfg = MODES[mode]
  const states = useMemo(() => run(cfg.points, cfg.start), [cfg])
  const state = states[Math.min(step, states.length - 1)]
  const last = step >= states.length - 1
  const [lo, hi] = cfg.domain
  const sx = (x) => PAD.left + ((x - lo) / (hi - lo)) * SIZE
  const sy = (y) => PAD.top + ((hi - y) / (hi - lo)) * SIZE
  const value = stateInertia(cfg.points, state)
  const sizes = state.assignments
    ? [0, 1].map((k) => state.assignments.filter((a) => a === k).length)
    : null

  const choose = (m) => {
    setMode(m)
    setStep(0)
  }

  let status
  if (state.phase === 'start') {
    status = `Two centroids, marked with crosses, and no point assigned yet. The inertia at this start is ${one(value)}. Step to assign each point to its nearest centroid.`
  } else if (state.phase === 'assign') {
    status = `Assigned: ${sizes[0]} points to the blue centroid and ${sizes[1]} to the amber one. Inertia is ${one(value)}. Step to move each centroid to the mean of its points.`
  } else if (state.phase === 'update') {
    status = `Centroids moved to the means of their points. Inertia falls to ${one(value)}. Step to assign again.`
  } else if (mode === 'bad') {
    status = `Settled: no point switches, so the loop stops at inertia ${one(value)}. A better grouping exists, the left four points together and the right pair alone, at inertia ${one(BEST_BAD)}. The start decided which answer the loop found.`
  } else if (mode === 'rings') {
    status = `Settled on a left and right split at inertia ${one(value)}. Grouping the inner ring and the outer ring instead gives inertia ${one(RING_GROUPING)}, so the objective itself prefers the split that cuts both rings.`
  } else {
    status = `Settled: no point switches, so the loop stops. The centroids sit at the means of the two groups and inertia is ${one(value)}, down from ${one(stateInertia(cfg.points, states[0]))} at the start.`
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(states.length - 1, s + 1)), variant: 'primary', disabled: last },
    { label: 'Reset', onClick: () => setStep(0), disabled: step === 0 },
  ]
  const readouts = [
    { label: 'step', value: String(step) },
    { label: 'inertia', value: one(value) },
    { label: 'cluster sizes', value: sizes ? `${sizes[0]} and ${sizes[1]}` : 'not assigned' },
  ]

  return (
    <Figure
      eyebrow="Clustering"
      title="Assign, update, repeat"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step the two groups first and watch inertia fall from 32 to 16. Then try the bad start, where the loop settles at 26.5 even though a grouping at 10.5 exists, and the rings, where it settles on a split that cuts both rings."
    >
      <div className={shared.group} role="group" aria-label="Choose the points">
        <span className={shared.groupLabel}>points</span>
        {Object.entries(MODES).map(([key, m]) => (
          <button key={key} type="button" className={shared.btn} aria-pressed={mode === key} onClick={() => choose(key)}>
            {m.label}
          </button>
        ))}
      </div>
      <svg role="img" viewBox={`0 0 ${W} ${H}`} className={styles.plot} aria-label={`k-means on ${cfg.label}. ${status}`}>
        <rect x={r2(sx(lo))} y={r2(sy(hi))} width={SIZE} height={SIZE} fill="none" stroke={RULE} />
        {cfg.ticks.map((v) => (
          <g key={v}>
            <text x={r2(sx(v))} y={r2(sy(lo) + 15)} textAnchor="middle" fontFamily={MONO} fontSize={10} fill={FADE}>
              {v}
            </text>
            <text x={r2(sx(lo) - 6)} y={r2(sy(v) + 3)} textAnchor="end" fontFamily={MONO} fontSize={10} fill={FADE}>
              {v}
            </text>
          </g>
        ))}
        {cfg.points.map(([x, y], i) => {
          const a = state.assignments ? state.assignments[i] : null
          const fill = a === null ? FADE : COLOURS[a]
          return a === 1 ? (
            <rect key={i} x={r2(sx(x) - 4)} y={r2(sy(y) - 4)} width={8} height={8} fill={fill} />
          ) : (
            <circle key={i} cx={r2(sx(x))} cy={r2(sy(y))} r={4.5} fill={fill} />
          )
        })}
        {state.centroids.map(([x, y], k) => (
          <g key={k} stroke={COLOURS[k]} strokeWidth={2.5}>
            <line x1={r2(sx(x) - 7)} y1={r2(sy(y) - 7)} x2={r2(sx(x) + 7)} y2={r2(sy(y) + 7)} />
            <line x1={r2(sx(x) - 7)} y1={r2(sy(y) + 7)} x2={r2(sx(x) + 7)} y2={r2(sy(y) - 7)} />
          </g>
        ))}
      </svg>
      <p className={shared.caption}>
        Crosses are the two centroids. Points take the colour and shape of the centroid they are assigned to: blue circles
        for the first, amber squares for the second. Inertia is the sum of squared distances from each point to its
        centroid, computed from the points shown.
      </p>
    </Figure>
  )
}
