'use client'

import { useState } from 'react'
import Figure from './Figure'
import { FANOUT, SIZES, DEFAULT_ID, treeDepth, scanPages, lookupPath } from './btreeScaleData'
import { INK, FADE, ACCENT, BLUE, RULE, LINE, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './BTreeScaleViz.module.css'

const num = (x) => x.toLocaleString('en-US')

// ── geometry: up to three rows, one per node on the path, each a strip of 100 slots ──
const VB_W = 540
const STRIP_X = 20
const STRIP_W = 500
const SLOT_W = STRIP_W / FANOUT
const STRIP_H = 22
const ROW_PITCH = 92
const TOP = 26
const MAX_ROWS = 3
const VB_H = TOP + MAX_ROWS * ROW_PITCH - 22
const stripY = (row) => TOP + row * ROW_PITCH
const slotX = (slot) => r2(STRIP_X + slot * SLOT_W)

function nodeTitle(node, depth) {
  if (depth === 1) return 'the only node: root and leaf at once'
  if (node.kind === 'root') return 'root'
  if (node.kind === 'leaf') return `leaf ${num(node.nodeIndex + 1)} of ${num(node.nodesAtLevel)}`
  return `inner node ${num(node.nodeIndex + 1)} of ${num(node.nodesAtLevel)}`
}

function slotText(node) {
  if (node.kind === 'leaf') return `entry for id ${num(node.slotFirst)}, with a pointer to its row`
  return `pointer ${node.slot + 1}: ids ${num(node.slotFirst)} to ${num(node.slotLast)}`
}

export default function BTreeScaleViz() {
  const [rows, setRows] = useState(SIZES[0])
  const [id, setId] = useState(DEFAULT_ID[SIZES[0]])

  const path = lookupPath(rows, id)
  const depth = treeDepth(rows)
  const scan = scanPages(rows)

  const pickRows = (n) => {
    setRows(n)
    setId(DEFAULT_ID[n])
  }

  const status = `With ${num(rows)} rows the index is ${depth} ${depth === 1 ? 'level' : 'levels'} deep. Finding id ${num(id)} reads ${depth} index ${depth === 1 ? 'page' : 'pages'}; a full scan reads ${num(scan)}.`

  const readouts = [
    { label: 'rows in the table', value: num(rows) },
    { label: 'tree depth', value: depth },
    { label: 'index pages read', value: depth },
    { label: 'full scan pages read', value: num(scan) },
  ]

  return (
    <Figure
      eyebrow="Indexing"
      title="The same lookup at three table sizes"
      status={status}
      readouts={readouts}
      tryThis="Start at 14 rows and note the tree depth. Before you press 10,000 and then 1,000,000, guess the depth each time. Then move the id slider: does the number of pages read ever change?"
    >
      <div className={shared.group} role="group" aria-label="Rows in the table">
        <span className={shared.groupLabel}>rows</span>
        {SIZES.map((n) => (
          <button key={n} type="button" className={shared.btn} aria-pressed={n === rows} onClick={() => pickRows(n)}>{num(n)}</button>
        ))}
      </div>
      <div className={shared.group}>
        <label htmlFor="bts-id" className={shared.groupLabel}>look up id</label>
        <input id="bts-id" className={shared.slider} type="range" min={1} max={rows} step={1} value={id} onChange={(e) => setId(Number(e.target.value))} />
        <span className={styles.value}>{num(id)}</span>
      </div>

      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${VB_W} ${VB_H}`} style={{ width: '100%', maxWidth: 580, minWidth: 420, height: 'auto', display: 'block', margin: '0 auto' }} aria-label={`The index nodes read to find id ${num(id)}, top to bottom. Each node is drawn as a strip of ${FANOUT} slots with the slot the lookup follows marked. ${status}`}>
          {path.map((node, row) => {
            const y = stripY(row)
            const next = row < path.length - 1
            return (
              <g key={node.level} data-node={node.kind} data-slot={node.slot}>
                <text x={STRIP_X} y={y - 7} fontSize={11} fill={INK} fontFamily={MONO} fontWeight={700}>{nodeTitle(node, depth)}</text>
                <text x={STRIP_X + STRIP_W} y={y - 7} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="end">
                  ids {num(node.first)} to {num(node.last)}
                </text>
                <rect x={STRIP_X} y={y} width={STRIP_W} height={STRIP_H} fill="#ffffff" stroke={LINE} strokeWidth={1} />
                {Array.from({ length: node.slots }, (_, s) => (
                  <rect key={s} x={slotX(s)} y={y} width={r2(SLOT_W)} height={STRIP_H} fill={s === node.slot ? ACCENT : BLUE} fillOpacity={s === node.slot ? 1 : 0.22} stroke={RULE} strokeWidth={0.5} />
                ))}
                <text x={STRIP_X} y={y + STRIP_H + 14} fontSize={10.5} fill={ACCENT} fontFamily={MONO}>{slotText(node)}</text>
                <text x={STRIP_X + STRIP_W} y={y + STRIP_H + 14} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="end">
                  {node.slots} of {FANOUT} slots used
                </text>
                {next && (
                  <>
                    <line x1={slotX(node.slot)} y1={y + STRIP_H} x2={STRIP_X} y2={stripY(row + 1)} stroke={ACCENT} strokeWidth={1} opacity={0.5} />
                    <line x1={r2(slotX(node.slot) + SLOT_W)} y1={y + STRIP_H} x2={STRIP_X + STRIP_W} y2={stripY(row + 1)} stroke={ACCENT} strokeWidth={1} opacity={0.5} />
                  </>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      <p className={shared.caption}>
        The table&apos;s ids run from 1 to the number of rows, the index is on id, and every node holds up to {FANOUT}{' '}
        entries, packed full. The path is computed for the id chosen. A page here is one node or {FANOUT} table rows.
        Real nodes hold a few hundred entries, real trees are not packed full, and the top levels are usually already
        in memory.
      </p>
    </Figure>
  )
}
