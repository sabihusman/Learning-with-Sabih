'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import ChoiceGroup from './ChoiceGroup'
import { usePacedInterval } from './usePacedInterval'
import { ACCENT, AMBER, BLUE, FADE, LINE, OK, OK_SOFT, RULE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './SortingViz.module.css'
import { ALGOS, INPUTS, PIVOTS, memoryNote, runSort, stabilityBreaks } from './sortingData'

const PLAY_MS = 120

// ── bar geometry ────────────────────────────────────────────────────────────────────
const VB_W = 560
const PAD = 8
const PLOT_TOP = 12
const PLOT_H = 134
const BASE_Y = PLOT_TOP + PLOT_H
const N = 14
const PITCH = (VB_W - 2 * PAD) / N
const BAR_W = PITCH - 7
const TAG_H = 16

// ── call-tree strip: one row per recursion depth, each call drawn across the
//    positions it covers, so it lines up with the bars above ──
const ROW_H = 11
const ROW_GAP = 3

const COLOR = { base: BLUE, compare: ACCENT, pivot: AMBER, settled: OK_SOFT, done: OK }

function barColor(i, f) {
  if (f.done) return COLOR.done
  if (f.pivot === i) return COLOR.pivot
  if (f.compare && (i === f.compare[0] || i === f.compare[1])) return COLOR.compare
  if (f.write === i) return COLOR.compare
  if (i < f.settledTo || i >= f.settledFrom) return COLOR.settled
  return COLOR.base
}

function nodeStyle(state) {
  if (state === 'active') return { fill: ACCENT, fillOpacity: 0.85, stroke: ACCENT }
  if (state === 'done') return { fill: OK_SOFT, fillOpacity: 1, stroke: OK }
  return { fill: 'none', fillOpacity: 1, stroke: FADE }
}

function stabilityLine(arr) {
  const breaks = stabilityBreaks(arr)
  if (breaks.length === 0) return 'Equal keys kept their original order: every a is still before its b. This sort is stable on this input.'
  return `Equal keys swapped order: ${breaks.join(', ')}. This sort is not stable.`
}

export default function SortingViz() {
  const [algoKey, setAlgoKey] = useState('bubble')
  const [inputId, setInputId] = useState('shuffled')
  const [pivotRule, setPivotRule] = useState('last')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [lastRun, setLastRun] = useState(null)

  const algo = ALGOS.find((a) => a.id === algoKey)
  const input = INPUTS.find((i) => i.id === inputId)
  const { frames, nodes } = useMemo(() => runSort(algoKey, inputId, pivotRule), [algoKey, inputId, pivotRule])
  const last = frames.length - 1
  const f = frames[step]
  const done = step >= last
  const isPlaying = playing && !done
  const recursive = nodes.length > 0
  const rows = recursive ? Math.max(...nodes.map((n) => n.depth)) : 0
  const runName = `${algo.label}${algoKey === 'quick' ? ` (${pivotRule} pivot)` : ''}, ${input.label}`

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame), paced by the shared animation-speed multiplier.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(last, s + 1)))

  // snapshot the current run into "last run" memory so two runs can be compared
  const snapshot = () => {
    if (step > 0) setLastRun({ name: runName, comparisons: f.comparisons, secondary: f.secondary, label: algo.secondary, complete: done })
  }
  const restart = (change) => {
    snapshot()
    setPlaying(false)
    setStep(0)
    change()
  }
  const selectAlgo = (key) => key !== algoKey && restart(() => setAlgoKey(key))

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(last, s + 1)), variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: () => restart(() => {}), disabled: step === 0 },
  ]

  const readouts = [
    { label: 'comparisons', value: f.comparisons },
    { label: algo.secondary, value: f.secondary },
    { label: 'extra memory', value: memoryNote(algoKey, f) },
    { label: 'step', value: `${step} / ${last}` },
  ]

  const band = f.range ? { x: PAD + f.range[0] * PITCH + 1, w: (f.range[1] - f.range[0] + 1) * PITCH - 2 } : null
  const showTags = inputId === 'duplicates'
  const maxV = Math.max(...input.values) // bar height is relative to the largest value in this input
  const barsH = BASE_Y + (showTags ? TAG_H : 6)
  const treeH = rows * (ROW_H + ROW_GAP) + 4

  return (
    <Figure
      eyebrow="Sorting"
      title="Four sorts on one array"
      controls={controls}
      speedControl
      status={f.note}
      readouts={readouts}
      tryThis="Run Bubble sort to the end, then Merge sort on the same bars, and compare the counts in the last-run line. Switch the input to already sorted and run Quicksort with the last-element pivot, then the middle-element pivot. Then pick the input with duplicates and check which sorts keep every a before its b."
    >
      <div className={shared.group} role="group" aria-label="Sorting algorithm">
        {ALGOS.map((a) => (
          <button key={a.id} type="button" className={shared.btn} aria-pressed={a.id === algoKey} onClick={() => selectAlgo(a.id)} data-testid={`sort-algo-${a.id}`}>
            {a.label}
          </button>
        ))}
      </div>
      <div className={styles.choices}>
        <ChoiceGroup
          label="input"
          options={INPUTS}
          value={inputId}
          onChange={(v) => v !== inputId && restart(() => setInputId(v))}
          testPrefix="sort-input"
        />
        {algoKey === 'quick' && (
          <ChoiceGroup
            label="pivot"
            options={PIVOTS}
            value={pivotRule}
            onChange={(v) => v !== pivotRule && restart(() => setPivotRule(v))}
            testPrefix="sort-pivot"
          />
        )}
      </div>

      <svg viewBox={`0 0 ${VB_W} ${barsH}`} className={styles.svg} role="img" aria-label={`${runName}, ${N} bars`} data-testid="sort-bars">
        {band && <rect x={band.x} y={PLOT_TOP - 4} width={band.w} height={PLOT_H + 8} rx={3} fill={ACCENT} fillOpacity={0.08} />}
        {f.arr.map((item, i) => (
          <g key={i}>
            <rect
              className={styles.bar}
              x={PAD + i * PITCH + (PITCH - BAR_W) / 2}
              y={PLOT_TOP}
              width={BAR_W}
              height={PLOT_H}
              rx={2}
              fill={barColor(i, f)}
              style={{ transform: `scaleY(${item.v / maxV})` }}
            />
            {showTags && (
              <text x={PAD + i * PITCH + PITCH / 2} y={BASE_Y + 12} className={styles.tag} textAnchor="middle">
                {item.tag}
              </text>
            )}
          </g>
        ))}
        <line x1={PAD} y1={BASE_Y} x2={VB_W - PAD} y2={BASE_Y} stroke={RULE} strokeWidth={1} />
      </svg>

      {recursive ? (
        <div className={styles.tree}>
          <div className={styles.treeHead}>Calls, one row per recursion depth</div>
          <svg viewBox={`0 0 ${VB_W} ${treeH}`} className={styles.svg} role="img" aria-label={`${algo.label} call tree, ${rows} levels deep`} data-testid="sort-tree" data-rows={rows}>
            {nodes.map((node) => {
              const state = f.nodeState[node.id]
              if (!state) return null
              const s = nodeStyle(state)
              const x = PAD + node.lo * PITCH + 1
              const w = (node.hi - node.lo + 1) * PITCH - 2
              const y = 2 + (node.depth - 1) * (ROW_H + ROW_GAP)
              return (
                <g key={node.id} data-testid={`sort-node-${node.lo}-${node.hi}`} data-state={state}>
                  <rect x={x} y={y} width={w} height={ROW_H} rx={2} fill={s.fill} fillOpacity={s.fillOpacity} stroke={s.stroke} strokeWidth={1} />
                  {algoKey === 'quick' && state === 'done' && node.pivot !== undefined && (
                    <rect x={PAD + node.pivot * PITCH + PITCH / 2 - 3} y={y} width={6} height={ROW_H} fill={OK} />
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      ) : (
        <p className={styles.treeNone}>{`${algo.label} is not recursive: it loops over the array, so there is no call tree and no stack to grow.`}</p>
      )}

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: COLOR.compare }} />
          comparing or writing
        </span>
        {algoKey === 'quick' && (
          <span className={shared.legendItem}>
            <span className={shared.swatch} style={{ background: COLOR.pivot }} />
            pivot
          </span>
        )}
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: COLOR.settled }} />
          settled
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: COLOR.done }} />
          done
        </span>
        {recursive && (
          <span className={shared.legendItem}>
            <span className={shared.swatch} style={{ background: 'none', border: `1px solid ${LINE}` }} />
            call waiting on its children
          </span>
        )}
      </div>

      {showTags && done && (
        <p className={styles.stability} data-testid="sort-stability">
          {stabilityLine(f.arr)}
        </p>
      )}

      {lastRun && (
        <p className={styles.lastRun}>
          Last run, {lastRun.name}: <strong>{lastRun.comparisons}</strong> comparisons, <strong>{lastRun.secondary}</strong> {lastRun.label}
          {!lastRun.complete && ' (partial)'}
        </p>
      )}

      <p className={shared.caption}>
        Four textbook sorts run on the same fixed 14-item arrays, and every counter, call and memory figure comes from
        the run itself. Quicksort uses the Lomuto partition; real libraries pick pivots more carefully and switch to
        insertion sort on small ranges, so their worst case is much harder to hit than the sorted-input case here.
      </p>
    </Figure>
  )
}
