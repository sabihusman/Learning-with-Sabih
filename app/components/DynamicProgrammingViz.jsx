'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, FADE, ACCENT, LINE, MUTED_BG, CATEGORICAL } from './vizPalette'
import { buildNaive, buildMemo, callCounts, fibValue, fibTable } from './dpData'
import shared from './vizShared.module.css'
import styles from './DynamicProgrammingViz.module.css'

const MIN_N = 4
const MAX_N = 7 // n=8 already needs 34 leaves; cap where the naive tree still reads
const DEFAULT_N = 6
const PLAY_MS = 320

// ── layout ──────────────────────────────────────────────────────────────────────────
const NODE_W = 30
const NODE_H = 22
const LEAF_SPACING = 38
const LEVEL_H = 52
const PAD_X = 22
const PAD_TOP = 16

// assign each leaf an x slot, each parent the midpoint of its children; flatten to a
// pre-order list (the order the calls actually happen in)
function layoutTree(root) {
  let leaf = 0
  let maxDepth = 0
  const assign = (node, depth) => {
    node.depth = depth
    maxDepth = Math.max(maxDepth, depth)
    if (node.children.length === 0) {
      node.slot = leaf
      leaf += 1
    } else {
      node.children.forEach((c) => assign(c, depth + 1))
      node.slot = (node.children[0].slot + node.children[node.children.length - 1].slot) / 2
    }
  }
  assign(root, 0)
  const nodes = []
  const edges = []
  const flatten = (node, parent) => {
    node.id = nodes.length
    node.x = PAD_X + node.slot * LEAF_SPACING + NODE_W / 2
    node.y = PAD_TOP + node.depth * LEVEL_H + NODE_H / 2
    nodes.push(node)
    if (parent) edges.push({ from: parent, to: node })
    node.children.forEach((c) => flatten(c, node))
  }
  flatten(root, null)
  const width = PAD_X * 2 + (leaf - 1) * LEAF_SPACING + NODE_W
  const height = PAD_TOP * 2 + maxDepth * LEVEL_H + NODE_H
  return { nodes, edges, width, height, count: nodes.length }
}

// one identity colour per subproblem value k (drawn as a light fill with a matching
// stroke), so equal subproblems share a colour and the repetition is visible at a glance
const colorForK = (k) => CATEGORICAL[k % CATEGORICAL.length]
const K_FILL_OPACITY = 0.2
const TABLE_PITCH = 50
const TABLE_PAD = 12

export default function DynamicProgrammingViz() {
  const [n, setN] = useState(DEFAULT_N)
  const [mode, setMode] = useState('naive')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const { naive, memo, memoCounts, table } = useMemo(
    () => ({ naive: layoutTree(buildNaive(n)), memo: layoutTree(buildMemo(n)), memoCounts: callCounts(buildMemo(n)), table: fibTable(n) }),
    [n],
  )
  const isTable = mode === 'table'
  const tree = mode === 'naive' ? naive : memo
  const total = isTable ? table.length - 1 : tree.count
  const done = step >= total
  const isPlaying = playing && !done

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier. The tick closure always sees the current total.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(total, s + 1)))

  const onStep = () => setStep((s) => Math.min(total, s + 1))
  const reset = () => {
    setPlaying(false)
    setStep(0)
  }
  const selectMode = (m) => {
    if (m === mode) return
    setPlaying(false)
    setStep(0)
    setMode(m)
  }
  const selectN = (value) => {
    setPlaying(false)
    setStep(0)
    setN(value)
  }

  const current = !isTable && step > 0 ? tree.nodes[step - 1] : null
  const tf = table[Math.min(step, table.length - 1)]
  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]
  const readouts = [
    { label: 'naive calls', value: naive.count },
    { label: 'memoized calls', value: memo.count },
    { label: 'of which cache hits', value: memoCounts.cached },
    { label: 'table additions', value: n - 1 },
    { label: `fib(${n})`, value: fibValue(n) },
  ]
  const MODE_NAME = { naive: 'Naive', memo: 'Memoized', table: 'Table' }
  let status
  if (isTable) {
    if (step === 0) status = `Table fills fib(0) to fib(${n}) in order: ${n + 1} cells, ${n - 1} additions, no recursion. Step or play.`
    else if (tf.current <= 1) status = `Cell ${tf.current}: fib(${tf.current}) = ${tf.current}, a base case.`
    else status = `Cell ${tf.current}: fib(${tf.current}) = fib(${tf.current - 1}) + fib(${tf.current - 2}) = ${tf.cells[tf.current - 1]} + ${tf.cells[tf.current - 2]} = ${tf.cells[tf.current]}.`
  } else if (step === 0) status = `${MODE_NAME[mode]} fib(${n}) makes ${total} calls. Step or play to trace them in order.`
  else
    status = `Call ${step} of ${total}: fib(${current.k})${current.type === 'cached' ? ' is a cache hit, not expanded' : current.type === 'base' ? ' is a base case' : ''}.`

  // svg never upscales past its natural size, so the lean memoized tree stays visibly
  // smaller than the sprawling naive one instead of both filling the width
  const svgMaxW = Math.min(tree.width, 660)

  return (
    <Figure
      eyebrow="Optimization"
      title="Dynamic programming"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Trace fib(6) in each mode. In Naive, equal-colored nodes repeat all over the tree. In Memoized, each value is computed once and later requests become dashed cache hits. In Table, the same values fill left to right, each from the two cells before it. Then move n from 4 to 7 and watch how each count grows."
    >
      <div className={shared.group} role="group" aria-label="Strategy">
        {[['naive', 'Naive'], ['memo', 'Memoized'], ['table', 'Table']].map(([k, label]) => (
          <button key={k} type="button" className={shared.btn} aria-pressed={k === mode} onClick={() => selectMode(k)}>
            {label}
          </button>
        ))}
        <span className={styles.nControl}>
          <label htmlFor="dp-n" className={shared.groupLabel}>n</label>
          <input id="dp-n" className={`${shared.slider} ${styles.nSlider}`} type="range" min={MIN_N} max={MAX_N} step={1} value={n} onChange={(e) => selectN(Number(e.target.value))} />
          <span className={styles.nValue}>{n}</span>
        </span>
      </div>

      {isTable ? (
        <>
        <div className={styles.treeWrap}>
          <svg viewBox={`0 0 ${TABLE_PAD * 2 + (n + 1) * TABLE_PITCH} 72`} className={styles.svg} style={{ maxWidth: `${TABLE_PAD * 2 + (n + 1) * TABLE_PITCH}px` }} role="img" aria-label={`Table of fib(0) to fib(${n}), ${tf.cells.length} cells filled`}>
            {Array.from({ length: n + 1 }, (_, i) => {
              const filled = i < tf.cells.length
              const isCur = i === tf.current
              const isFrom = tf.from.includes(i)
              const x = TABLE_PAD + i * TABLE_PITCH
              return (
                <g key={i} data-cell={i} data-state={isCur ? 'current' : isFrom ? 'from' : filled ? 'filled' : 'empty'}>
                  <rect x={x} y={34} width={TABLE_PITCH - 6} height={30} rx={3} fill={filled ? colorForK(i) : '#ffffff'} fillOpacity={filled ? K_FILL_OPACITY : 1} stroke={isCur ? ACCENT : isFrom ? ACCENT : filled ? colorForK(i) : LINE} strokeWidth={isCur ? 2.5 : isFrom ? 1.8 : 1} strokeDasharray={isFrom ? '3 2' : undefined} />
                  <text x={x + (TABLE_PITCH - 6) / 2} y={54} className={styles.nodeText} fill={INK} textAnchor="middle">{filled ? tf.cells[i] : ''}</text>
                  <text x={x + (TABLE_PITCH - 6) / 2} y={24} className={styles.nodeText} fill={FADE} textAnchor="middle">{i}</text>
                </g>
              )
            })}
          </svg>
        </div>
        <div className={shared.legend}>
          <span className={shared.legendItem}>k above each cell, fib(k) inside</span>
          <span className={shared.legendItem}>dashed: the two cells the current one adds</span>
        </div>
        </>
      ) : (
      <div className={styles.treeWrap}>
          <svg viewBox={`0 0 ${tree.width} ${tree.height}`} className={styles.svg} style={{ maxWidth: `${svgMaxW}px` }} role="img" aria-label={`${mode} Fibonacci call tree for fib(${n})`}>
            {tree.edges.map((e, i) => {
              const made = e.to.id < step
              return <line key={i} x1={e.from.x} y1={e.from.y + NODE_H / 2} x2={e.to.x} y2={e.to.y - NODE_H / 2} stroke={LINE} strokeWidth={1.25} opacity={made ? 1 : 0.3} />
            })}
            {tree.nodes.map((node) => {
              const made = node.id < step
              const isCurrent = node.id === step - 1
              const cached = node.type === 'cached'
              return (
                <g key={node.id} className={styles.node}>
                  <rect
                    opacity={made ? 1 : 0.28}
                    x={node.x - NODE_W / 2}
                    y={node.y - NODE_H / 2}
                    width={NODE_W}
                    height={NODE_H}
                    rx={4}
                    fill={cached ? MUTED_BG : colorForK(node.k)}
                    fillOpacity={cached ? 1 : K_FILL_OPACITY}
                    stroke={isCurrent ? ACCENT : cached ? LINE : colorForK(node.k)}
                    strokeWidth={isCurrent ? 2.5 : 1}
                    strokeDasharray={cached ? '3 2' : undefined}
                  />
                  <text x={node.x} y={node.y + 4} opacity={made ? 1 : 0.65} className={styles.nodeText} fill={cached && made ? FADE : INK} textAnchor="middle">{node.k}</text>
                </g>
              )
            })}
          </svg>
        </div>
      )}

      <p className={shared.caption}>
        Each tree node is one call to fib(k), and the trees, counts, and table are computed for real. In memoized mode,
        solid nodes are computations and dashed nodes are cache hits; the memoized-calls readout counts both, and the
        cache-hits readout says how many of them were lookups. Table mode makes no calls at all: it fills each cell from
        the two before it. n is kept small so the naive tree stays readable; its blow-up gets far worse for larger n.
      </p>
    </Figure>
  )
}
