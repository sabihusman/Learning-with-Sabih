'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, FADE, ACCENT, OK, AMBER, AMBER_BG, LINE, PANEL } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './GraphTraversalViz.module.css'
import { NODES, EDGES, nodePos, GRAPH_VIEWBOX } from './graphData'
import { buildTrace } from './graphTraversalData'

const PLAY_MS = 700


// ── static code panel ───────────────────────────────────────────────────────────────
// A written-out version of the loop above. Its ONLY input is `algo`: it never reads
// `step` or `frames`, and nothing in it highlights or advances as the traversal runs.
// Exactly two lines change between the modes, and those two carry the markers; every
// other line is byte-identical in both listings.
const MARK_PRIMARY = 'the difference'
const MARK_SECONDARY = 'so the orders compare fairly'

function codeListing(algo) {
  const bfs = algo === 'bfs'
  return [
    { text: 'const frontier = [start]' },
    { text: 'const visited = new Set()' },
    { text: '' },
    { text: 'while (frontier.length) {' },
    { text: bfs ? '  const node = frontier.shift()' : '  const node = frontier.pop()', mark: 'primary' },
    { text: '  if (visited.has(node)) continue' },
    { text: '  visited.add(node)' },
    { text: '  visit(node)' },
    {
      text: bfs ? '  for (const nb of neighbours(node)) {' : '  for (const nb of [...neighbours(node)].reverse()) {',
      mark: 'secondary',
    },
    { text: '    if (!visited.has(nb)) frontier.push(nb)' },
    { text: '  }' },
    { text: '}' },
  ]
}

const NODE_FILL = { plain: PANEL, frontier: AMBER_BG, visited: OK, current: ACCENT }
const NODE_STROKE = { plain: FADE, frontier: AMBER, visited: OK, current: ACCENT }
const R = 17

export default function GraphTraversalViz() {
  const [algo, setAlgo] = useState('bfs')
  const [start, setStart] = useState('A')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => buildTrace(algo, start), [algo, start])
  const total = frames.length - 1 // steps: every node taken off the frontier, visited or skipped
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
  }
  const selectAlgo = (a) => {
    if (a === algo) return
    setPlaying(false)
    setStep(0)
    setAlgo(a)
  }
  const selectStart = (id) => {
    setPlaying(false)
    setStep(0)
    setStart(id)
  }

  const order = f.order
  const visitedCount = order.size
  const frontier = f.frontier
  const sequence = [...order.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0])

  const nodeState = (id) => {
    if (f.current === id) return 'current'
    if (order.has(id)) return 'visited'
    if (frontier.includes(id)) return 'frontier'
    return 'plain'
  }

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'algorithm', value: algo === 'bfs' ? 'BFS (queue)' : 'DFS (stack)' },
    { label: 'step', value: `${step} / ${total}` },
    { label: 'visited', value: `${visitedCount} / ${NODES.length}` },
    { label: 'frontier', value: frontier.length },
  ]

  let status = `Visited: ${sequence.join(', ')}${done ? ' (done)' : ''}`
  if (step === 0) status = `Start at ${start}. Step to run ${algo === 'bfs' ? 'breadth-first' : 'depth-first'} search.`
  else if (f.skipped) status = `${f.skipped} came off the frontier again but is already visited, so this copy is skipped.`

  const isStack = algo === 'dfs'
  // for the panel: queue shows front-first; stack shows top-first (top = last pushed)
  const panelItems = isStack ? [...frontier].reverse() : [...frontier]

  return (
    <Figure
      eyebrow="Graphs"
      title="Graph traversal"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Pick BFS, click a node to start, and step, watching the frontier panel. Then switch to DFS and run it from the same start. Compare the visit numbers that fill the nodes, and note which two lines of the code listing change."
    >
      <div className={shared.group} role="group" aria-label="Traversal algorithm">
        {[['bfs', 'BFS'], ['dfs', 'DFS']].map(([k, label]) => (
          <button key={k} type="button" className={shared.btn} aria-pressed={k === algo} onClick={() => selectAlgo(k)}>
            {label}
          </button>
        ))}
        <span className={styles.startHint}>start: click a node</span>
      </div>

      <div className={styles.layout}>
        <div className={styles.graphWrap}>
          <svg viewBox={`0 0 ${GRAPH_VIEWBOX.width} ${GRAPH_VIEWBOX.height}`} className={styles.svg} role="img" aria-label={`Graph of ${NODES.length} nodes; ${algo === 'bfs' ? 'breadth' : 'depth'}-first traversal from ${start}`}>
            {EDGES.map(({ from, to }, i) => {
              const a = nodePos(from)
              const b = nodePos(to)
              return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={LINE} strokeWidth={1.5} />
            })}
            {NODES.map((n) => {
              const st = nodeState(n.id)
              const visitNum = order.get(n.id)
              return (
                <g key={n.id} className={styles.node} onClick={() => selectStart(n.id)} style={{ cursor: 'pointer' }}>
                  <circle cx={n.x} cy={n.y} r={R} fill={NODE_FILL[st]} stroke={st === 'plain' && n.id === start ? ACCENT : NODE_STROKE[st]} strokeWidth={st === 'plain' && n.id === start ? 2.5 : st === 'plain' ? 1.5 : 2.5} />
                  <text x={n.x} y={n.y + 4} className={styles.nodeLabel} fill={st === 'visited' || st === 'current' ? '#ffffff' : INK} textAnchor="middle">
                    {visitNum != null ? visitNum : n.id}
                  </text>
                  {visitNum != null && (
                    <text x={n.x + R - 1} y={n.y - R + 3} className={styles.nodeTag} textAnchor="middle">{n.id}</text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelLabel}>{isStack ? 'Stack (LIFO)' : 'Queue (FIFO)'}</div>
          <div className={`${styles.frontier} ${isStack ? styles.stack : styles.queue}`}>
            {panelItems.length === 0 ? (
              <div className={styles.frontierEmpty}>empty</div>
            ) : (
              panelItems.map((id, i) => (
                <div
                  key={`${id}-${i}`}
                  className={`${styles.frontierItem} ${i === 0 ? styles.frontierHead : ''} ${order.has(id) ? styles.frontierStale : ''}`}
                  title={order.has(id) ? `${id} is already visited; this copy will be skipped` : undefined}
                >
                  {id}
                  {i === 0 && <span className={styles.headTag}>{isStack ? 'top' : 'front'}</span>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className={styles.codePanel} data-testid="traversal-code">
        <div className={styles.codeHead}>{algo === 'bfs' ? 'BFS' : 'DFS'}</div>
        <div className={styles.code}>
          {codeListing(algo).map((line, i) => (
            <div key={i} className={styles.codeRow}>
              <code className={styles.codeText}>{line.text === '' ? ' ' : line.text}</code>
              {line.mark && (
                <span className={line.mark === 'primary' ? styles.markPrimary : styles.markSecondary}>
                  {line.mark === 'primary' ? MARK_PRIMARY : MARK_SECONDARY}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <p className={shared.caption}>
        Both traversals run on one hand-made 8-node graph, taking neighbors in alphabetical order, so every run from a
        given start is the same; the panel shows the frontier the loop is using at each step. The listing is that loop
        with the step recording left out. Real graphs are far larger, and their neighbor order depends on how the edges
        are stored.
      </p>
    </Figure>
  )
}
