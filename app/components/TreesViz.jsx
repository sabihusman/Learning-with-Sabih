'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { FOREST_SIZES, FULL_DEPTH, TEST, TRAIN, accuracy, depthOf, forest, grow, leaves, predict, vote } from './treesData'
import { ACCENT, AMBER, AMBER_BG, BLUE, BLUE_BG, FADE, MONO, RULE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './TreesViz.module.css'

const SPAN = 10
const UNIT = 30
const PAD = { left: 24, right: 8, top: 8, bottom: 22 }
const W = PAD.left + SPAN * UNIT + PAD.right
const H = PAD.top + SPAN * UNIT + PAD.bottom
const CELLS = 40
const CELL = SPAN / CELLS
const sx = (x) => PAD.left + x * UNIT
const sy = (y) => PAD.top + (SPAN - y) * UNIT

const pct = (v) => `${(v * 100).toFixed(1)}%`
const MAX_DEPTH = depthOf(grow(TRAIN, FULL_DEPTH))

export default function TreesViz() {
  const [mode, setMode] = useState('tree')
  const [depth, setDepth] = useState(0)
  const [sizeIndex, setSizeIndex] = useState(0)

  const trees = useMemo(() => Array.from({ length: MAX_DEPTH + 1 }, (_, d) => grow(TRAIN, d)), [])
  const woods = useMemo(() => forest(TRAIN, FOREST_SIZES[FOREST_SIZES.length - 1]), [])

  const k = FOREST_SIZES[sizeIndex]
  const model = mode === 'tree' ? (p) => predict(trees[depth], p) : (p) => vote(woods.slice(0, k), p)
  const trainAcc = accuracy(model, TRAIN)
  const testAcc = accuracy(model, TEST)

  const cells = []
  for (let i = 0; i < CELLS; i += 1) {
    for (let j = 0; j < CELLS; j += 1) {
      const c = model([(i + 0.5) * CELL, (j + 0.5) * CELL])
      cells.push({ i, j, c })
    }
  }

  const choose = (m) => {
    setMode(m)
    setDepth(0)
    setSizeIndex(0)
  }

  let controls
  let readouts
  let status
  if (mode === 'tree') {
    const t = trees[depth]
    controls = [
      { label: 'Step', onClick: () => setDepth((d) => Math.min(MAX_DEPTH, d + 1)), variant: 'primary', disabled: depth >= MAX_DEPTH },
      { label: 'Grow fully', onClick: () => setDepth(MAX_DEPTH), disabled: depth >= MAX_DEPTH },
      { label: 'Reset', onClick: () => setDepth(0), disabled: depth === 0 },
    ]
    readouts = [
      { label: 'depth', value: String(depth) },
      { label: 'leaves', value: String(leaves(t)) },
      { label: 'training points right', value: pct(trainAcc) },
      { label: 'new points right', value: pct(testAcc) },
    ]
    if (depth === 0) status = 'No questions yet: the tree is one leaf, and it gives every point the more common class. Step to add a level of splits.'
    else if (depth >= MAX_DEPTH) status = `Fully grown: ${leaves(t)} leaves, and every training point is right. On 400 new points it gets ${pct(testAcc)} right.`
    else status = `Depth ${depth}: ${leaves(t)} leaves. ${pct(trainAcc)} of the training points are right, and ${pct(testAcc)} of 400 new points.`
  } else {
    controls = [
      { label: 'Step', onClick: () => setSizeIndex((s) => Math.min(FOREST_SIZES.length - 1, s + 1)), variant: 'primary', disabled: sizeIndex >= FOREST_SIZES.length - 1 },
      { label: 'Reset', onClick: () => setSizeIndex(0), disabled: sizeIndex === 0 },
    ]
    readouts = [
      { label: 'trees', value: String(k) },
      { label: 'training points right', value: pct(trainAcc) },
      { label: 'new points right', value: pct(testAcc) },
    ]
    status =
      k === 1
        ? `One fully grown tree, trained on a bootstrap sample and choosing each split from one random measurement. It gets ${pct(testAcc)} of 400 new points right. Step to add trees.`
        : `${k} trees vote, each grown fully on its own bootstrap sample. The majority gets ${pct(testAcc)} of 400 new points right.`
  }

  const label = mode === 'tree' ? `A decision tree of depth ${depth}` : `A random forest of ${k} trees`

  return (
    <Figure
      eyebrow="Decision trees"
      title="One tree, then a forest"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step the tree one level at a time and watch both scores. Training points improve at almost every level; new points peak at depth 3 and then fall. Grow it fully, then switch to the forest and step from 1 tree to 50."
    >
      <div className={shared.group} role="group" aria-label="Choose the model">
        <span className={shared.groupLabel}>model</span>
        <button type="button" className={shared.btn} aria-pressed={mode === 'tree'} onClick={() => choose('tree')}>
          one tree
        </button>
        <button type="button" className={shared.btn} aria-pressed={mode === 'forest'} onClick={() => choose('forest')}>
          random forest
        </button>
      </div>
      <svg role="img" viewBox={`0 0 ${W} ${H}`} className={styles.plot} aria-label={`${label}. ${status}`}>
        {cells.map(({ i, j, c }) => (
          <rect key={`${i}-${j}`} x={sx(i * CELL)} y={sy((j + 1) * CELL)} width={CELL * UNIT + 0.5} height={CELL * UNIT + 0.5} fill={c === 1 ? BLUE_BG : AMBER_BG} />
        ))}
        <rect x={sx(0)} y={sy(SPAN)} width={SPAN * UNIT} height={SPAN * UNIT} fill="none" stroke={RULE} />
        {[0, 2, 4, 6, 8, 10].map((v) => (
          <g key={v}>
            <text x={sx(v)} y={sy(0) + 15} textAnchor="middle" fontFamily={MONO} fontSize={10} fill={FADE}>
              {v}
            </text>
            <text x={sx(0) - 6} y={sy(v) + 3} textAnchor="end" fontFamily={MONO} fontSize={10} fill={FADE}>
              {v}
            </text>
          </g>
        ))}
        {TRAIN.map(([x, y, c]) => {
          const wrong = model([x, y]) !== c
          const stroke = wrong ? ACCENT : '#ffffff'
          const sw = wrong ? 2 : 1
          return c === 1 ? (
            <circle key={`${x}-${y}`} data-wrong={wrong} cx={sx(x)} cy={sy(y)} r={4.5} fill={BLUE} stroke={stroke} strokeWidth={sw} />
          ) : (
            <rect key={`${x}-${y}`} data-wrong={wrong} x={sx(x) - 4} y={sy(y) - 4} width={8} height={8} fill={AMBER} stroke={stroke} strokeWidth={sw} />
          )
        })}
      </svg>
      <p className={shared.caption}>
        Blue circles and amber squares are the 60 training points, and the shading is the class the model gives each part of the page.
        A red outline marks a training point the model gets wrong. The 400 new points come from the same source and are scored but
        not drawn. The forest is fixed by a seed, so it is the same each time.
      </p>
    </Figure>
  )
}
