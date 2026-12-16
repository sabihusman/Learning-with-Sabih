'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { NAMES, OPS, frames, groups, layout, opText, tallest } from './unionFindData'
import { ACCENT, ACCENT_SOFT, BLUE, BLUE_BG, FADE, INK, MONO, RULE } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './UnionFindViz.module.css'

const W = 360
const ROW = 38
const R = 13
const TOP = 22

export default function UnionFindViz() {
  const [byRank, setByRank] = useState(false)
  const [compress, setCompress] = useState(false)
  const [t, setT] = useState(0)

  const all = useMemo(() => frames({ byRank, compress }), [byRank, compress])
  const s = all[t]
  // room for the tallest tree this run ever builds, so the drawing does not jump between steps
  const maxDepth = Math.max(1, ...all.map(tallest))
  const H = TOP + maxDepth * ROW + R + 12
  const total = OPS.length
  const pos = layout(s)
  const span = Math.max(1, Math.max(...pos.map((p) => p.x)))
  const step = Math.min(34, (W - 2 * (R + 8)) / span)
  const x0 = (W - span * step) / 2
  const px = (i) => r2(x0 + pos[i].x * step)
  const py = (i) => r2(TOP + pos[i].d * ROW)

  const onPath = new Set(s.last ? s.last.path : [])
  const nextOp = t < total ? opText(OPS[t]) : 'none'

  let status
  if (!s.last) status = `Ten items, each in a group of its own. Next: ${nextOp}.`
  else if (s.last.op[0] === 'find') {
    const tail = compress && s.last.hops > 1 ? ' Path compression then points every item on the way straight at the root.' : ''
    status = `${opText(s.last.op)} followed ${s.last.hops} ${s.last.hops === 1 ? 'pointer' : 'pointers'} to the root, ${NAMES[s.last.root]}.${tail}`
  } else {
    status = s.last.joined
      ? `${opText(s.last.op)}: ${s.last.hops} ${s.last.hops === 1 ? 'hop' : 'hops'} to find the two roots, then ${NAMES[s.last.child]} now points at ${NAMES[s.last.parent]}.`
      : `${opText(s.last.op)}: already in the same group.`
  }
  if (t >= total) status += ' That was the last operation.'

  const controls = [
    { label: 'Step', onClick: () => setT((v) => Math.min(total, v + 1)), variant: 'primary', disabled: t >= total },
    { label: 'Run all', onClick: () => setT(total), disabled: t >= total },
    { label: 'Reset', onClick: () => setT(0), disabled: t === 0 },
  ]
  const readouts = [
    { label: 'next', value: nextOp },
    { label: 'tallest tree', value: String(tallest(s)) },
    { label: 'groups', value: String(groups(s)) },
    { label: 'hops, last operation', value: s.last ? String(s.last.hops) : '0' },
    { label: 'hops in total', value: String(s.hops) },
  ]

  return (
    <Figure
      eyebrow="Disjoint sets"
      title="Ten items, one pointer each"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Run all with both improvements off and note the tallest tree and the hops in total. Then switch on union by rank, then path compression, then both, and compare. Step through the finds one at a time to see path compression flatten the tree."
    >
      <div className={shared.group} role="group" aria-label="Improvements">
        <span className={shared.groupLabel}>improvements</span>
        <button type="button" className={shared.btn} aria-pressed={byRank} onClick={() => setByRank((v) => !v)}>
          union by rank
        </button>
        <button type="button" className={shared.btn} aria-pressed={compress} onClick={() => setCompress((v) => !v)}>
          path compression
        </button>
      </div>
      <svg role="img" viewBox={`0 0 ${W} ${H}`} className={styles.forest} aria-label={`A forest of ${groups(s)} trees over ten items. Tallest tree: ${tallest(s)}. ${status}`}>
        <defs>
          <marker id="uf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={FADE} />
          </marker>
          <marker id="uf-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={ACCENT} />
          </marker>
        </defs>
        {s.parent.map((p, i) => {
          if (p === i) return null
          const dx = px(p) - px(i)
          const dy = py(p) - py(i)
          const len = Math.hypot(dx, dy) || 1
          const hot = onPath.has(i) && onPath.has(p)
          return (
            <line
              key={`e${i}`}
              data-testid="pointer"
              x1={r2(px(i) + (dx / len) * R)}
              y1={r2(py(i) + (dy / len) * R)}
              x2={r2(px(p) - (dx / len) * (R + 2))}
              y2={r2(py(p) - (dy / len) * (R + 2))}
              stroke={hot ? ACCENT : FADE}
              strokeWidth={hot ? 2 : 1.3}
              markerEnd={hot ? 'url(#uf-arrow-hot)' : 'url(#uf-arrow)'}
            />
          )
        })}
        {NAMES.map((name, i) => {
          const root = s.parent[i] === i
          const hot = onPath.has(i)
          return (
            <g key={name} data-testid="item" data-item={name} data-depth={pos[i].d}>
              <circle cx={px(i)} cy={py(i)} r={R} fill={hot ? ACCENT_SOFT : root ? BLUE_BG : '#ffffff'} stroke={hot ? ACCENT : root ? BLUE : RULE} strokeWidth={root || hot ? 2 : 1.2} />
              <text x={px(i)} y={r2(py(i) + 4)} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={INK}>
                {name}
              </text>
            </g>
          )
        })}
      </svg>
      <p className={shared.caption}>
        Each arrow is a parent pointer. Roots, with a blue outline, point to themselves and name their group. Red marks the items
        the last operation passed through. A hop is one pointer followed. Union with both improvements off puts the first
        item&apos;s root under the second&apos;s. Union by rank puts the root of lower rank under the root of higher rank, and
        breaks ties the same way as plain union.
      </p>
    </Figure>
  )
}
