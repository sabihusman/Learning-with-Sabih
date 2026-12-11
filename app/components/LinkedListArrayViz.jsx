'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { FADE, ACCENT, ACCENT_SOFT, BLUE, OK, LINE } from './vizPalette'
import { VALUES, N, INSERT_VALUE, MEMORY_LINES, arrayStates, listStates, memoryMap } from './linkedListData'
import shared from './vizShared.module.css'
import styles from './LinkedListArrayViz.module.css'

// The smallest SVG label (10px) must render at >= 7px on a phone:
// ceil(7 x 580 / 10) = 406, so the drawing scrolls sideways below that width.
const SVG_MIN_WIDTH = 406

const PLAY_MS = 650

const OPS = [
  { key: 'front', label: 'Insert at front' },
  { key: 'middle', label: 'Insert in middle' },
  { key: 'delete', label: 'Delete' },
  { key: 'access', label: 'Access by index' },
]

const MEMORY = memoryMap()

// ── geometry ───────────────────────────────────────────────────────────────────────
const VB_W = 580
const VB_H = 372
const ARR_Y = 40
const CELL_W = 52
const CELL_H = 40
const CELL_PITCH = 62
const ARR_MARGIN = 44
const arrCellX = (s) => ARR_MARGIN + s * CELL_PITCH

const ROW_Y = 214
const NODE_W = 50
const NODE_H = 38
const NODE_PITCH = 68
const LIST_MARGIN = 70
const listX = (i) => LIST_MARGIN + i * NODE_PITCH
const HEAD_X = LIST_MARGIN - 40
const NEW_Y = ROW_Y - 60
const DEL_Y = ROW_Y + 54
const MEM_Y = 316
const MEM_X = ARR_MARGIN
const MEM_W = (VB_W - ARR_MARGIN * 2) / MEMORY_LINES

export default function LinkedListArrayViz() {
  const [op, setOp] = useState('front')
  const [accessIndex, setAccessIndex] = useState(N - 1)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const aStates = useMemo(() => arrayStates(op, accessIndex), [op, accessIndex])
  const lStates = useMemo(() => listStates(op, accessIndex), [op, accessIndex])
  const total = Math.max(aStates.length, lStates.length)
  const done = step >= total - 1
  const isPlaying = playing && !done

  const a = aStates[Math.min(step, aStates.length - 1)]
  const l = lStates[Math.min(step, lStates.length - 1)]
  const aDone = step >= aStates.length - 1
  const lDone = step >= lStates.length - 1

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier. The tick closure always sees the current total.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(total - 1, s + 1)))

  const onStep = () => setStep((s) => Math.min(total - 1, s + 1))
  const reset = () => {
    setPlaying(false)
    setStep(0)
  }
  const selectOp = (key) => {
    if (key === op) return
    setPlaying(false)
    setStep(0)
    setOp(key)
  }
  const selectIndex = (i) => {
    setPlaying(false)
    setStep(0)
    setAccessIndex(i)
  }

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'array shifts', value: a.shifts },
    { label: 'list walked', value: l.walked },
    { label: 'list pointers', value: l.pointers },
    { label: 'cache lines, array', value: a.lines.length },
    { label: 'cache lines, list', value: l.lines.length },
  ]

  const status = `Array: ${a.note}  ·  List: ${l.note}`

  // list rendering helpers
  const newNodeX = l.newNode ? (l.newNode.after === null ? listX(0) : (listX(l.newNode.after) + listX(l.newNode.after + 1)) / 2) : 0
  const boxOf = (id) => (id === 'new' ? { x: newNodeX, y: NEW_Y } : { x: listX(id), y: ROW_Y })
  const links = []
  if (l.order.length) {
    links.push({ from: { x: HEAD_X + 14, y: ROW_Y + NODE_H / 2 }, to: boxLeft(boxOf(l.order[0])) })
    for (let i = 0; i < l.order.length - 1; i += 1) links.push({ from: boxRight(boxOf(l.order[i])), to: boxLeft(boxOf(l.order[i + 1])) })
    const lastBox = boxOf(l.order[l.order.length - 1])
    links.push({ from: boxRight(lastBox), to: { x: listX(N - 1) + NODE_PITCH * 0.62, y: ROW_Y + NODE_H / 2 } })
  }

  return (
    <Figure
      eyebrow="Data structures"
      title="Linked list vs array"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Run insert at front, then access index 6, and read both kinds of cost. The shift and walk counts are the Big-O story. The cache-line counts are what the hardware pays: watch which boxes in the memory strip light up for each structure."
    >
      <div className={shared.group} role="group" aria-label="Operation">
        {OPS.map((o) => (
          <button key={o.key} type="button" className={shared.btn} aria-pressed={o.key === op} onClick={() => selectOp(o.key)}>
            {o.label}
          </button>
        ))}
      </div>

      {op === 'access' && (
        <div className={shared.group}>
          <span className={shared.groupLabel}>index</span>
          {VALUES.map((_, i) => (
            <button key={i} type="button" className={shared.btn} aria-pressed={i === accessIndex} onClick={() => selectIndex(i)}>
              {i}
            </button>
          ))}
        </div>
      )}

      <div className={shared.scroll}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className={styles.svg}
        style={{ minWidth: SVG_MIN_WIDTH }}
        role="img"
        aria-label="An array row above a linked-list row, both holding the same values"
      >
        <defs>
          <marker id="llva-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={FADE} />
          </marker>
        </defs>

        <text x={ARR_MARGIN} y={22} className={styles.section}>ARRAY</text>
        <text x={ARR_MARGIN} y={150} className={styles.section}>LINKED LIST</text>
        {aDone && <text x={VB_W - ARR_MARGIN} y={22} className={styles.doneTag} textAnchor="end">done</text>}
        {lDone && <text x={VB_W - ARR_MARGIN} y={150} className={styles.doneTag} textAnchor="end">done</text>}

        {/* array cells (move between slots; CSS transform glide) */}
        {a.slots.map((cell, s) =>
          cell ? (
            <g key={cell.id} className={styles.cellG} style={{ transform: `translate(${arrCellX(s)}px, ${ARR_Y}px)` }}>
              <rect width={CELL_W} height={CELL_H} rx={3} fill={a.hi === s ? ACCENT : BLUE} stroke="#ffffff" strokeWidth={1} />
              <text x={CELL_W / 2} y={CELL_H / 2 + 5} className={styles.cellText} fill="#ffffff" textAnchor="middle">{cell.value}</text>
            </g>
          ) : null
        )}
        {/* array index labels at fixed positions */}
        {Array.from({ length: a.slots.length }, (_, s) => (
          <text key={`idx${s}`} x={arrCellX(s) + CELL_W / 2} y={ARR_Y + CELL_H + 15} className={styles.idx} textAnchor="middle">{s}</text>
        ))}

        {/* linked-list pointers */}
        {links.map((ln, i) => (
          <line key={`ln${i}`} x1={ln.from.x} y1={ln.from.y} x2={ln.to.x} y2={ln.to.y} stroke={FADE} strokeWidth={1.5} markerEnd="url(#llva-arrow)" />
        ))}
        <text x={HEAD_X} y={ROW_Y + NODE_H / 2 + 4} className={styles.marker} textAnchor="middle">head</text>
        <text x={listX(N - 1) + NODE_PITCH * 0.62 + 6} y={ROW_Y + NODE_H / 2 + 4} className={styles.marker} textAnchor="start">null</text>

        {/* linked-list nodes at FIXED positions (they never move) */}
        {VALUES.map((v, i) =>
          l.deletedId === i ? null : (
            <g key={`n${i}`}>
              <rect x={listX(i)} y={ROW_Y} width={NODE_W} height={NODE_H} rx={4} fill={l.cursor === i ? ACCENT : OK} stroke="#ffffff" strokeWidth={1} />
              <text x={listX(i) + NODE_W / 2} y={ROW_Y + NODE_H / 2 + 5} className={styles.cellText} fill="#ffffff" textAnchor="middle">{v}</text>
            </g>
          )
        )}
        {/* deleted node, dropped below and greyed */}
        {l.deletedId != null && (
          <g key="deleted" className={styles.fade}>
            <rect x={listX(l.deletedId)} y={DEL_Y} width={NODE_W} height={NODE_H} rx={4} fill={LINE} stroke="#ffffff" strokeWidth={1} />
            <text x={listX(l.deletedId) + NODE_W / 2} y={DEL_Y + NODE_H / 2 + 5} className={styles.cellText} fill={FADE} textAnchor="middle">{VALUES[l.deletedId]}</text>
          </g>
        )}
        {/* newly inserted node, above the row */}
        {l.newNode && (
          <g key="newnode" className={styles.fade}>
            <rect x={newNodeX} y={NEW_Y} width={NODE_W} height={NODE_H} rx={4} fill={OK} stroke="#ffffff" strokeWidth={1} />
            <text x={newNodeX + NODE_W / 2} y={NEW_Y + NODE_H / 2 + 5} className={styles.cellText} fill="#ffffff" textAnchor="middle">{INSERT_VALUE}</text>
          </g>
        )}

        {/* memory strip: one box per 64-byte cache line; touched lines light up */}
        <text x={MEM_X} y={MEM_Y - 10} className={styles.section}>MEMORY, ONE BOX PER 64-BYTE CACHE LINE</text>
        {MEMORY.map((cell, i) => {
          const byArray = a.lines.includes(i)
          const byList = l.lines.includes(i)
          const touched = byArray || byList
          const showNew = cell && cell.kind === 'new' && !l.newNode && !byList
          const label = !cell || showNew ? '' : cell.kind === 'array' ? 'arr' : cell.value
          const fill = touched ? ACCENT_SOFT : !cell || showNew ? '#ffffff' : cell.kind === 'array' ? '#e6eef8' : '#e3f1ec'
          return (
            <g key={`m${i}`} data-line={i} data-touched={touched ? 'yes' : 'no'}>
              <rect x={MEM_X + i * MEM_W + 1} y={MEM_Y} width={MEM_W - 2} height={26} rx={2} fill={fill} stroke={touched ? ACCENT : LINE} strokeWidth={touched ? 1.6 : 1} />
              <text x={MEM_X + i * MEM_W + MEM_W / 2} y={MEM_Y + 17} className={styles.memText} textAnchor="middle">{label}</text>
            </g>
          )
        })}
        <text x={MEM_X} y={MEM_Y + 42} className={styles.marker}>arr = one block holding all 8 array slots; numbered boxes = list nodes</text>
      </svg>
      </div>

      <p className={shared.caption}>
        Each cost is a real count of what happened on the structures above: array shifts are elements moved, and the
        list counts are nodes walked and pointers rewritten. The memory strip is a model: 8-byte values, 16-byte list
        nodes, 64-byte cache lines, the array in one block, and list nodes placed on scattered lines as if allocated at
        different times; allocator bookkeeping is left out. The structures are kept small so every step is visible.
      </p>
    </Figure>
  )
}

const boxLeft = (b) => ({ x: b.x, y: b.y + NODE_H / 2 })
const boxRight = (b) => ({ x: b.x + NODE_W, y: b.y + NODE_H / 2 })
