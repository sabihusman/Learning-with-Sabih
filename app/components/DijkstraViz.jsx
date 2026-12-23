'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, FADE, ACCENT, OK, OK_SOFT, AMBER_BG, PANEL, PAPER, LINE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './DijkstraViz.module.css'
import { NODES, EDGES, NODE_IDS, nodePos, GRAPH_VIEWBOX } from './graphData'
import { E, V, fmt, isStale, runDijkstra } from './dijkstraData'

const PLAY_MS = 650
const R = 18

const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`)
const entryText = (e) => `(${e.d}, ${e.node})`

export default function DijkstraViz() {
  const [source, setSource] = useState('A')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [target, setTarget] = useState(null)

  const { frames, dist: finalDist, pred } = useMemo(() => runDijkstra(source), [source])
  const total = frames.length - 1
  const f = frames[step]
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
    setTarget(null)
  }
  const selectSource = (id) => {
    setPlaying(false)
    setStep(0)
    setTarget(null)
    setSource(id)
  }
  const onNodeClick = (id) => {
    if (done) setTarget(id)
    else selectSource(id)
  }

  // shortest-path highlight (only once the run is complete and a target is chosen)
  const pathNodes = []
  const pathEdges = new Set()
  if (done && target) {
    let cur = target
    pathNodes.unshift(cur)
    while (cur !== source && pred.has(cur)) {
      const p = pred.get(cur)
      pathEdges.add(edgeKey(p, cur))
      pathNodes.unshift(p)
      cur = p
    }
  }
  const pathNodeSet = new Set(pathNodes)

  const nodeFill = (id) => {
    if (pathNodeSet.has(id)) return OK
    if (f.current === id) return ACCENT
    if (f.finalized.has(id)) return OK_SOFT
    if (f.dist.get(id) !== Infinity) return AMBER_BG
    return PANEL
  }
  // White text only on the two dark fills (path, current); the finalized fill is
  // light, so ink stays legible on it.
  const nodeText = (id) => (pathNodeSet.has(id) || f.current === id ? '#ffffff' : INK)

  const edgeStroke = (a, b) => {
    if (pathEdges.has(edgeKey(a, b))) return { stroke: OK, width: 3.5 }
    if (f.relaxEdge && edgeKey(f.relaxEdge[0], f.relaxEdge[1]) === edgeKey(a, b)) return { stroke: ACCENT, width: 3 }
    return { stroke: LINE, width: 1.5 }
  }

  const finalizedCount = f.finalized.size
  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 && target === null },
  ]
  const readouts = [
    { label: 'source', value: source },
    { label: 'finalized', value: `${finalizedCount} / ${NODE_IDS.length}` },
    { label: 'path cost', value: done && target ? fmt(finalDist.get(target)) : '-' },
    { label: 'queue operations', value: `${f.pushes} pushes, ${f.pops} pops (${f.stale} stale)` },
  ]
  const status = done && target ? `Shortest path ${source} to ${target}: ${pathNodes.join(' → ')} (cost ${fmt(finalDist.get(target))})` : f.note

  return (
    <Figure
      eyebrow="Graphs"
      title="Dijkstra's shortest path"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Pick a source and step through the run, watching the queue: a step pops the smallest entry, or relaxes an edge and pushes an entry only if the new distance is cheaper. Before H is finalized, predict which of its entries will come out first. When the run ends, click any node to trace its cheapest path."
    >
      <div className={shared.group}>
        <span className={shared.groupLabel}>source</span>
        {NODE_IDS.map((id) => (
          <button key={id} type="button" className={shared.btn} aria-pressed={id === source} onClick={() => selectSource(id)}>
            {id}
          </button>
        ))}
      </div>

      <svg viewBox={`0 0 ${GRAPH_VIEWBOX.width} ${GRAPH_VIEWBOX.height}`} className={styles.svg} role="img" aria-label={`Weighted graph; Dijkstra from ${source}`}>
        {EDGES.map(({ from, to }, i) => {
          const a = nodePos(from)
          const b = nodePos(to)
          const s = edgeStroke(from, to)
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={s.stroke} strokeWidth={s.width} className={styles.edge} />
        })}
        {EDGES.map(({ from, to, weight }, i) => {
          const a = nodePos(from)
          const b = nodePos(to)
          const mx = (a.x + b.x) / 2
          const my = (a.y + b.y) / 2
          return (
            <g key={`w${i}`}>
              <rect x={mx - 8} y={my - 8} width={16} height={15} rx={2} fill={PAPER} opacity={0.92} />
              <text x={mx} y={my + 3} className={styles.weight} textAnchor="middle">{weight}</text>
            </g>
          )
        })}
        {NODES.map((n) => (
          <g key={n.id} onClick={() => onNodeClick(n.id)} style={{ cursor: 'pointer' }} className={styles.node}>
            <circle cx={n.x} cy={n.y} r={R} fill={nodeFill(n.id)} stroke={n.id === source ? ACCENT : FADE} strokeWidth={n.id === source ? 2.5 : 1.5} />
            <text x={n.x} y={n.y + 4} className={styles.dist} fill={nodeText(n.id)} textAnchor="middle">{fmt(f.dist.get(n.id))}</text>
            <text x={n.x} y={n.y - R - 3} className={styles.nodeTag} textAnchor="middle">{n.id}</text>
          </g>
        ))}
      </svg>

      <section className={styles.pq} data-testid="dj-queue" data-size={f.heap.length}>
        <div className={styles.pqHead}>Priority queue: a binary min-heap, shown in array order</div>
        <div className={styles.pqRow}>
          {f.heap.length === 0 && <span className={styles.pqEmpty}>empty</span>}
          {f.heap.map((e, i) => {
            const isPushed = f.pushed && e.d === f.pushed.d && e.node === f.pushed.node
            return (
              <span
                key={`${i}-${e.d}-${e.node}`}
                className={styles.pqCell}
                data-top={i === 0 || undefined}
                data-stale={isStale(e, f) || undefined}
                data-pushed={isPushed || undefined}
              >
                <span className={styles.pqIdx}>{i}</span>
                {entryText(e)}
              </span>
            )
          })}
        </div>
        <p className={styles.pqNote}>
          {f.popped ? `Just popped ${entryText(f.popped)}${f.staleEntry ? ', a stale entry' : ''}. ` : ''}
          {f.heap.length ? `Next to pop: ${entryText(f.heap[0])}, the smallest, always at index 0.` : 'Nothing left to pop.'}
        </p>
      </section>

      <p className={shared.caption}>
        Dijkstra runs on the same 8-node, 11-edge graph as Graph Traversal, using its hand-set weights, with a real binary
        min-heap as the queue; every distance, queue entry and path is computed by the run. Each push or pop costs
        O(log n) when the heap is changed in place, so the whole run is O((V + E) log V), here V = {V} and E = {E}; the
        figure copies the heap at each step so that it can show it. It needs non-negative
        weights; with a negative edge, locking in the nearest node is no longer safe, and Bellman-Ford is the standard
        alternative.
      </p>
    </Figure>
  )
}
