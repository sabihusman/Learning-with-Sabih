'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, FADE, ACCENT, OK, OK_SOFT, PANEL, PAPER, LINE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './MstViz.module.css'
import { NODES, EDGES, nodePos, GRAPH_VIEWBOX } from './graphData'
import { E, SORTED, V, edgeKey, queueView, runKruskal, runPrim } from './mstData'

const PLAY_MS = 650
const R = 16
const MODES = ['Kruskal', 'Prim']

export default function MstViz() {
  const [mode, setMode] = useState('Kruskal')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const run = useMemo(() => (mode === 'Kruskal' ? runKruskal() : runPrim('A')), [mode])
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

  const taken = new Set(f.taken)
  const rejected = new Set(f.rejected || [])
  const edgeStroke = (key) => {
    if (f.current === key && f.result !== 'taken') return { stroke: ACCENT, width: 3, dash: '5 4' }
    if (f.current === key) return { stroke: ACCENT, width: 4, dash: null }
    if (taken.has(key)) return { stroke: OK, width: 4, dash: null }
    if (rejected.has(key)) return { stroke: LINE, width: 1.5, dash: '5 4' }
    return { stroke: LINE, width: 1.5, dash: null }
  }
  const touched = new Set(f.taken.flatMap((k) => k.split('-')))
  const inTree = (id) => (mode === 'Prim' ? f.inTree.has(id) : touched.has(id))
  const nodeFill = (id) => {
    if (mode === 'Prim' && f.added === id) return ACCENT
    return inTree(id) ? OK_SOFT : PANEL
  }

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]
  const readouts = [
    { label: 'tree edges', value: `${f.taken.length} / ${V - 1}` },
    { label: 'total weight', value: String(f.total) },
    mode === 'Kruskal'
      ? { label: 'groups', value: String(f.groups) }
      : { label: 'queue operations', value: `${f.pushes} pushes, ${f.pops} pops (${f.stale} stale)` },
  ]

  const kruskalState = (key) => {
    if (taken.has(key)) return 'taken'
    if (rejected.has(key)) return 'rejected'
    return 'waiting'
  }

  return (
    <Figure
      eyebrow="Graphs"
      title="Minimum spanning tree"
      controls={controls}
      speedControl
      status={done ? `${f.note} Same tree either way: total weight ${run.total}.` : f.note}
      readouts={readouts}
      tryThis="Step Kruskal to the end and note which edge it skips and why. Then switch to Prim and predict, before each step, which edge leaves the tree most cheaply. Both runs end on the same seven edges."
    >
      <div className={shared.group}>
        <span className={shared.groupLabel}>algorithm</span>
        {MODES.map((m) => (
          <button key={m} type="button" className={shared.btn} aria-pressed={m === mode} onClick={() => selectMode(m)}>
            {m}
          </button>
        ))}
      </div>

      <svg viewBox={`0 0 ${GRAPH_VIEWBOX.width} ${GRAPH_VIEWBOX.height}`} className={styles.svg} role="img" aria-label={`Weighted graph; ${mode} building a minimum spanning tree`}>
        {EDGES.map(({ from, to }) => {
          const a = nodePos(from)
          const b = nodePos(to)
          const s = edgeStroke(edgeKey(from, to))
          return <line key={edgeKey(from, to)} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash || undefined} className={styles.edge} />
        })}
        {EDGES.map(({ from, to, weight }) => {
          const a = nodePos(from)
          const b = nodePos(to)
          const mx = (a.x + b.x) / 2
          const my = (a.y + b.y) / 2
          return (
            <g key={`w${edgeKey(from, to)}`}>
              <rect x={mx - 8} y={my - 8} width={16} height={15} rx={2} fill={PAPER} opacity={0.92} />
              <text x={mx} y={my + 3} className={styles.weight} textAnchor="middle">{weight}</text>
            </g>
          )
        })}
        {NODES.map((n) => (
          <g key={n.id} className={styles.node}>
            <circle cx={n.x} cy={n.y} r={R} fill={nodeFill(n.id)} stroke={FADE} strokeWidth={1.5} />
            <text x={n.x} y={n.y + 4} className={styles.label} fill={mode === 'Prim' && f.added === n.id ? '#ffffff' : INK} textAnchor="middle">{n.id}</text>
          </g>
        ))}
      </svg>

      <section className={styles.list} data-testid="mst-list" data-mode={mode}>
        <div className={styles.listHead}>
          {mode === 'Kruskal' ? 'Edges, cheapest first' : 'Priority queue: edges leaving the tree, cheapest first'}
        </div>
        <div className={styles.row}>
          {mode === 'Kruskal'
            ? SORTED.map((e) => (
                <span key={e.key} className={styles.cell} data-state={kruskalState(e.key)} data-current={f.current === e.key || undefined}>
                  {e.key} ({e.w})
                </span>
              ))
            : queueView(f).map((e) => (
                <span key={`${e.node}-${e.d}`} className={styles.cell} data-state={e.stale ? 'stale' : 'queued'}>
                  {e.node} ({e.d})
                </span>
              ))}
          {mode === 'Prim' && f.heap.length === 0 && <span className={styles.empty}>empty</span>}
        </div>
      </section>

      <p className={shared.caption}>
        Both algorithms run on the same 8-node, 11-edge graph as Graph Traversal and Dijkstra&apos;s Shortest Path, with its
        hand-set weights; every choice, total and count is computed by the run. Kruskal checks groups with Union-Find;
        Prim starts from A and finds the cheapest edge leaving the tree with a binary min-heap. A spanning tree of V = {V}{' '}
        nodes always has V - 1 = {V - 1} edges, chosen here from E = {E}.
      </p>
    </Figure>
  )
}
