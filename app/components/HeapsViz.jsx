'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import {
  PRESETS,
  HEAP_SIZE,
  INSERT_VALUE,
  RAISED_VALUE,
  SCALING_SIZES,
  buildFrames,
  heapifyBound,
  insertBound,
  insertOneByOneSwaps,
  operationCosts,
  scalingRow,
  shuffledValues,
  leftOf,
  depthOf,
  offsetInDepth,
} from './heapsData'
import { INK, FADE, RULE, ACCENT, OK, OK_SOFT, OK_BG, ERR_BG, PANEL, CONTROL_BG, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './HeapsViz.module.css'

const PLAY_MS = 420

// Shared palette: ACCENT marks the two cells being compared, OK the two being
// swapped, OK_SOFT/OK_BG the tail locked into sorted order.

// The smallest label (index digits, 8.5 units) must render at >= 7px on a phone:
// ceil(7 x 480 / 8.5) = 396, so the drawing scrolls sideways below that width.
const SVG_MIN_WIDTH = 396

// ── geometry ────────────────────────────────────────────────────────────────────
// 15 nodes is exactly a full tree of depth 4, so every level is complete and the
// tree and the array line up index for index with no gaps to explain away.
const VB_W = 480
const VB_H = 296
const LEVEL_Y = [28, 82, 136, 190]
const R = 17

const nodeX = (i) => (offsetInDepth(i) + 0.5) * (VB_W / 2 ** depthOf(i))
const nodeY = (i) => LEVEL_Y[depthOf(i)]

const PAD = 10
const CELL_PITCH = (VB_W - 2 * PAD) / HEAP_SIZE
const CELL_W = CELL_PITCH - 4
const CELL_H = 30
const CELL_Y = 232
const cellX = (i) => PAD + i * CELL_PITCH + (CELL_PITCH - CELL_W) / 2

// One state per index, shared by BOTH views so a highlight always lands on the
// same value twice: once in the tree, once in the array.
function stateOf(i, f) {
  if (f.swap && (i === f.swap[0] || i === f.swap[1])) return 'swap'
  if (i >= f.heapSize) return 'locked'
  if (f.compare && (i === f.compare[0] || i === f.compare[1])) return 'compare'
  if (f.focus === i) return 'focus'
  return 'plain'
}

const FILL = { swap: OK_BG, compare: ERR_BG, locked: OK_BG, focus: '#ffffff', plain: PANEL }
const STROKE = { swap: OK, compare: ACCENT, locked: OK_SOFT, focus: INK, plain: RULE }
const TEXT = { swap: OK, compare: ACCENT, locked: OK, focus: INK, plain: INK }
const WEIGHT = { swap: 2, compare: 2, locked: 1.4, focus: 2, plain: 1 }

const PHASE_LABEL = { build: 'build', sort: 'empty', done: 'done' }

export default function HeapsViz() {
  const [presetKey, setPresetKey] = useState(PRESETS[0].key)
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const values = useMemo(
    () => (presetKey === 'shuffle' ? shuffledValues(shuffleSeed) : PRESETS.find((p) => p.key === presetKey).values),
    [presetKey, shuffleSeed],
  )
  const sim = useMemo(() => buildFrames(values), [values])
  const costs = useMemo(() => operationCosts(sim.heapArray), [sim])
  const oneByOne = useMemo(() => insertOneByOneSwaps(values), [values])
  const scaling = useMemo(() => SCALING_SIZES.map(scalingRow), [])
  const frames = sim.frames
  const last = frames.length - 1
  const f = frames[step]
  const done = step >= last
  const isPlaying = playing && !done

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier that AnimationSpeedControl drives.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(last, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }
  const pickPreset = (key) => {
    if (key === presetKey) return
    restart()
    setPresetKey(key)
  }
  const shuffle = () => {
    restart()
    setShuffleSeed((s) => s + 1)
    setPresetKey('shuffle')
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(last, s + 1)), variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'phase', value: PHASE_LABEL[f.phase] },
    { label: 'step', value: `${step} / ${last}` },
    { label: 'comparisons', value: f.comparisons },
    { label: 'swaps', value: f.swaps },
    {
      label: 'build swaps per item',
      value: step > sim.buildEndStep ? `${sim.stats.build.swaps} / ${HEAP_SIZE} = ${(sim.stats.build.swaps / HEAP_SIZE).toFixed(2)}` : '-',
    },
  ]

  return (
    <Figure
      eyebrow="Heaps"
      title="A max-heap, built then emptied"
      controls={controls}
      speedControl
      status={f.note}
      readouts={readouts}
      tryThis="Build with each preset and compare the swap counts when the build ends. Predict which preset needs the most before you run it. Then read the costs table under the figure: which operation stays at 0 swaps, and which grows with the height of the tree?"
    >
      <div className={styles.heapFigure}>
        <div className={shared.group}>
          <span className={shared.groupLabel}>array</span>
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              className={shared.btn}
              aria-pressed={presetKey === p.key}
              onClick={() => pickPreset(p.key)}
            >
              {p.label}
            </button>
          ))}
          <button type="button" className={shared.btn} aria-pressed={presetKey === 'shuffle'} onClick={shuffle}>
            Shuffle
          </button>
        </div>

        <div className={shared.scroll}>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className={styles.svg}
          style={{ minWidth: SVG_MIN_WIDTH }}
          role="img"
          aria-label={`Max-heap of ${HEAP_SIZE} values, phase ${PHASE_LABEL[f.phase]}, step ${step} of ${last}, ${f.comparisons} comparisons and ${f.swaps} swaps so far. Array is ${f.arr.join(', ')}.`}
        >
          {/* tree view: parent above its two children */}
          {f.arr.map((_, i) => {
            const l = leftOf(i)
            return [l, l + 1]
              .filter((c) => c < HEAP_SIZE)
              .map((c) => (
                <line
                  key={`edge-${i}-${c}`}
                  x1={nodeX(i)}
                  y1={nodeY(i)}
                  x2={nodeX(c)}
                  y2={nodeY(c)}
                  stroke={c >= f.heapSize || i >= f.heapSize ? CONTROL_BG : RULE}
                  strokeWidth={1.3}
                />
              ))
          })}
          {f.arr.map((v, i) => {
            const st = stateOf(i, f)
            return (
              <g key={`node-${i}`}>
                <circle cx={nodeX(i)} cy={nodeY(i)} r={R} fill={FILL[st]} stroke={STROKE[st]} strokeWidth={WEIGHT[st]} />
                <text
                  x={nodeX(i)}
                  y={nodeY(i) + 4}
                  fontSize={12}
                  fontFamily={MONO}
                  fontWeight={700}
                  fill={TEXT[st]}
                  textAnchor="middle"
                >
                  {v}
                </text>
              </g>
            )
          })}

          {/* array view: same order, same index */}
          <text x={PAD} y={CELL_Y - 8} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.1em">
            SAME VALUES, FLAT: INDEX i HAS CHILDREN 2i+1 AND 2i+2
          </text>
          {f.arr.map((v, i) => {
            const st = stateOf(i, f)
            return (
              <g key={`cell-${i}`}>
                <rect
                  x={cellX(i)}
                  y={CELL_Y}
                  width={CELL_W}
                  height={CELL_H}
                  rx={4}
                  fill={FILL[st]}
                  stroke={STROKE[st]}
                  strokeWidth={WEIGHT[st]}
                />
                <text
                  x={cellX(i) + CELL_W / 2}
                  y={CELL_Y + 19}
                  fontSize={11}
                  fontFamily={MONO}
                  fontWeight={700}
                  fill={TEXT[st]}
                  textAnchor="middle"
                >
                  {v}
                </text>
                <text
                  x={cellX(i) + CELL_W / 2}
                  y={CELL_Y + CELL_H + 12}
                  fontSize={8.5}
                  fontFamily={MONO}
                  fill={FADE}
                  textAnchor="middle"
                >
                  {i}
                </text>
              </g>
            )
          })}
        </svg>
        </div>

        <section className={styles.costs} data-testid="heap-costs">
          <div className={styles.costsHead}>What each operation costs on this heap ({costs.n} items, {costs.height} levels below the root)</div>
          <table className={styles.costsTable}>
            <thead>
              <tr>
                <th>operation</th>
                <th>cost</th>
                <th>on this heap</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>peek at the largest</td>
                <td className={styles.big}>O(1)</td>
                <td>{`read index 0: ${costs.root}, no swaps`}</td>
              </tr>
              <tr>
                <td>insert</td>
                <td className={styles.big}>O(log n)</td>
                <td>{`insert ${INSERT_VALUE}: item ${costs.n + 1} starts level ${costs.insertHeight}, then sifts up ${costs.insertSwaps} swaps to the root`}</td>
              </tr>
              <tr>
                <td>extract the largest</td>
                <td className={styles.big}>O(log n)</td>
                <td>{`first extract: the new root sifts down ${costs.extractSwaps} swaps (at most ${costs.height})`}</td>
              </tr>
              <tr>
                <td>increase a key</td>
                <td className={styles.big}>O(log n)</td>
                <td>{`raise ${costs.minValue} (index ${costs.minIndex}) to ${RAISED_VALUE}: sifts up ${costs.raiseSwaps} swaps`}</td>
              </tr>
              <tr>
                <td>build from an array</td>
                <td className={styles.big}>O(n)</td>
                <td>{`bottom-up: ${sim.stats.build.swaps} swaps (worst case ${heapifyBound(HEAP_SIZE)}); inserting one at a time: ${oneByOne} (worst case ${insertBound(HEAP_SIZE)})`}</td>
              </tr>
              <tr>
                <td>heapsort</td>
                <td className={styles.big}>O(n log n)</td>
                <td>{`${sim.stats.total.swaps} swaps in all: ${sim.stats.build.swaps} to build, ${sim.stats.sort.swaps} to empty`}</td>
              </tr>
            </tbody>
          </table>
          <div className={styles.costsHead}>Building from ascending values, the worst case for both methods</div>
          <table className={styles.costsTable} data-testid="heap-scaling">
            <thead>
              <tr>
                <th>n</th>
                <th>bottom-up swaps</th>
                <th>per item</th>
                <th>one-at-a-time swaps</th>
                <th>per item</th>
              </tr>
            </thead>
            <tbody>
              {scaling.map((r) => (
                <tr key={r.n}>
                  <td>{r.n}</td>
                  <td>{r.heapify}</td>
                  <td>{(r.heapify / r.n).toFixed(3)}</td>
                  <td>{r.insert}</td>
                  <td>{(r.insert / r.n).toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <p className={shared.caption}>
          Every swap, counter and table entry is computed by running the algorithms on the values shown; the tree and the
          array are drawn from the same state. Increase-key is the max-heap mirror of the decrease-key a min-heap offers;
          a heap-based Dijkstra can use it when it finds a cheaper route, or push a new entry instead.
        </p>
      </div>
    </Figure>
  )
}
