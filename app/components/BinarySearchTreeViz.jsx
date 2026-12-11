'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { OK, BLUE_SOFT, ACCENT, ACCENT_SOFT, LINE, INK } from './vizPalette'
import {
  BALANCED,
  SHUFFLED,
  DEGENERATE,
  contains,
  insert,
  search,
  remove,
  inorder,
  heightOf,
  countOf,
  minHeight,
  buildTree,
  layoutTree,
} from './bstData'
import styles from './BinarySearchTreeViz.module.css'
import shared from './vizShared.module.css'

const WALK_MS = 480

// ── geometry ───────────────────────────────────────────────────────────────────────
const COL_W = 52
const ROW_H = 62
const R = 17
const PAD_X = 28
const PAD_TOP = 26

const NODE_FILL = { base: '#ffffff', visited: ACCENT_SOFT, current: ACCENT, found: OK, inserted: OK, target: ACCENT_SOFT }
const NODE_STROKE = { base: BLUE_SOFT, visited: ACCENT, current: ACCENT, found: OK, inserted: OK, target: ACCENT }
const NODE_TEXT = { base: INK, visited: INK, current: '#ffffff', found: '#ffffff', inserted: '#ffffff', target: INK }

// The empty tree has no nodes to size a viewBox from, so give the empty state the
// balanced preset's viewBox and the placeholder renders at a normal size.
const BALANCED_TREE = buildTree(BALANCED)
const EMPTY_COLS = countOf(BALANCED_TREE)
const EMPTY_ROWS = heightOf(BALANCED_TREE)

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

const DELETE_CASE = {
  leaf: 'it was a leaf, so it was simply removed',
  'one-child': 'it had one child, which moved up into its place',
}

export default function BinarySearchTreeViz() {
  const [tree, setTree] = useState(null)
  // anim: { kind: 'insert'|'search'|'delete'|'inorder', walk: [values], step, ... }
  const [anim, setAnim] = useState(null)
  const [input, setInput] = useState('')
  const [note, setNote] = useState(null)

  const walking = !!anim && anim.step < anim.walk.length - 1

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame), paced by the shared animation-speed multiplier.
  usePacedInterval(walking, WALK_MS, () => setAnim((a) => (a && a.step < a.walk.length - 1 ? { ...a, step: a.step + 1 } : a)))

  const done = !!anim && anim.step >= anim.walk.length - 1
  // A delete keeps the old tree on screen until its walk has played out.
  const shown = anim && anim.kind === 'delete' && !done ? anim.before : tree

  const { pos, edges } = useMemo(() => layoutTree(shown), [shown])
  const height = heightOf(tree)
  const count = countOf(tree)
  const shownCount = countOf(shown)
  const cols = shownCount === 0 ? EMPTY_COLS : shownCount
  const rows = shownCount === 0 ? EMPTY_ROWS : heightOf(shown)
  const VB_W = PAD_X * 2 + (cols - 1) * COL_W
  const VB_H = PAD_TOP * 2 + Math.max(0, rows - 1) * ROW_H + 4
  const cx = (x) => PAD_X + x * COL_W
  const cy = (depth) => PAD_TOP + depth * ROW_H

  const parseValue = () => {
    // Number('') and Number('   ') are both 0, so guard the empty box explicitly.
    if (input.trim() === '') return null
    const v = Number(input)
    return Number.isInteger(v) ? v : null
  }
  const v = parseValue()
  const canAct = v !== null && !walking
  const isDuplicate = v !== null && contains(tree, v)

  const start = (next) => {
    setNote(null)
    setAnim({ step: 0, ...next })
  }

  const doInsert = () => {
    if (!canAct) return
    if (isDuplicate) {
      setAnim(null)
      setNote(`${v} is already in the tree. This tree keeps values distinct, so a duplicate is refused.`)
      return
    }
    const { root, path } = insert(tree, v)
    setTree(root)
    start({ kind: 'insert', walk: path.length ? path : [v], path, value: v })
  }
  const doSearch = () => {
    if (!canAct || tree === null) return
    const { path, found } = search(tree, v)
    start({ kind: 'search', walk: path, path, value: v, found })
  }
  const doDelete = () => {
    if (!canAct || tree === null) return
    const r = remove(tree, v)
    if (!r.found) {
      start({ kind: 'search', walk: r.path, path: r.path, value: v, found: false, wasDelete: true })
      return
    }
    setTree(r.root)
    start({ kind: 'delete', walk: [...r.path, ...r.successorPath], path: r.path, value: v, before: tree, deleteKind: r.kind, successor: r.successor, successorPath: r.successorPath })
  }
  const doInorder = () => {
    if (walking || tree === null) return
    const order = inorder(tree)
    start({ kind: 'inorder', walk: order, path: order })
  }
  const loadPreset = (values) => {
    setAnim(null)
    setNote(null)
    setTree(buildTree(values))
    setInput('')
  }
  const reset = () => {
    setAnim(null)
    setNote(null)
    setTree(null)
    setInput('')
  }

  const nodeState = (value) => {
    if (!anim) return 'base'
    if (anim.kind === 'insert' && value === anim.value) return done ? 'inserted' : 'pending'
    if (anim.kind === 'search' && done && anim.found && value === anim.value) return 'found'
    if (anim.kind === 'delete') {
      if (done) return anim.deleteKind === 'two-children' && value === anim.successor ? 'found' : 'base'
      if (value === anim.value && anim.step >= anim.path.length - 1) return 'target'
    }
    if (anim.kind === 'inorder') {
      const i = anim.walk.indexOf(value)
      if (i >= 0 && i < anim.step) return 'found'
      if (i === anim.step) return done ? 'found' : 'current'
      return 'base'
    }
    const i = anim.walk.indexOf(value)
    if (i >= 0 && i <= anim.step) return i === anim.step ? 'current' : 'visited'
    return 'base'
  }

  let comparisons = null
  if (anim && anim.kind !== 'inorder') comparisons = anim.path.length

  let status
  if (note) status = note
  else if (anim) {
    const k = anim.kind
    if (k === 'inorder') {
      const read = anim.walk.slice(0, anim.step + 1).join(', ')
      status = done ? `In-order walk read ${read}: the values in sorted order.` : `In-order: ${read}`
    } else if (!done) {
      const verb = k === 'search' ? (anim.wasDelete ? 'Looking for' : 'Searching for') : k === 'delete' ? 'Deleting' : 'Inserting'
      const inSuccessor = k === 'delete' && anim.step >= anim.path.length
      status = inSuccessor ? `Finding ${anim.value}'s successor: right once, then left as far as possible...` : `${verb} ${anim.value}...`
    } else if (k === 'insert') status = `Inserted ${anim.value} after ${plural(comparisons, 'comparison')}`
    else if (k === 'search' && anim.found) status = `Found ${anim.value} in ${plural(comparisons, 'comparison')}`
    else if (k === 'search') status = `${anim.value} is not in the tree (${plural(comparisons, 'comparison')})${anim.wasDelete ? ', so nothing was deleted' : ''}`
    else if (anim.deleteKind === 'two-children')
      status = `Deleted ${anim.value}: it had two children, so its successor ${anim.successor}, the smallest value in its right subtree, took its place`
    else status = `Deleted ${anim.value}: ${DELETE_CASE[anim.deleteKind]}`
  } else if (count === 0) {
    status = 'Empty tree. Load a preset, or insert a value.'
  } else {
    status = `Tree has ${plural(count, 'node')}, height ${height}.`
  }

  const readouts = [
    { label: 'tree height', value: height },
    { label: 'shortest possible', value: minHeight(count) },
    { label: 'node count', value: count },
    { label: 'comparisons', value: comparisons === null ? '-' : comparisons },
  ]

  return (
    <Figure
      eyebrow="Trees"
      title="Binary search trees"
      controls={[{ label: 'Reset', onClick: reset, disabled: tree === null && anim === null }]}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Load each preset and compare the tree height with the shortest possible height: the same seven values make a tree of 3, 4, or 7 levels depending only on insert order. Search for 7 in each. Then delete a leaf, a node with one child, and the root, and watch how each case repairs the tree. Finish with the in-order walk."
    >
      <div className={shared.group} role="group" aria-label="Populate the tree">
        <button type="button" className={shared.btn} disabled={walking} onClick={() => loadPreset(BALANCED)}>
          Balanced preset
        </button>
        <button type="button" className={shared.btn} disabled={walking} onClick={() => loadPreset(SHUFFLED)}>
          Shuffled preset
        </button>
        <button type="button" className={shared.btn} disabled={walking} onClick={() => loadPreset(DEGENERATE)}>
          Degenerate preset
        </button>
      </div>

      <div className={shared.group}>
        <input
          className={shared.input}
          type="number"
          value={input}
          placeholder="value"
          aria-label="Value to insert, search, or delete"
          onChange={(e) => {
            setInput(e.target.value)
            setNote(null)
          }}
        />
        <button type="button" className={shared.btn} data-variant="primary" disabled={!canAct} onClick={doInsert}>
          Insert
        </button>
        <button type="button" className={shared.btn} disabled={!canAct || tree === null} onClick={doSearch}>
          Search
        </button>
        <button type="button" className={shared.btn} disabled={!canAct || tree === null} onClick={doDelete}>
          Delete
        </button>
        <button type="button" className={shared.btn} disabled={walking || tree === null} onClick={doInorder}>
          In-order walk
        </button>
      </div>

      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.svg} role="img" aria-label={`Binary search tree with ${shownCount} nodes and height ${heightOf(shown)}`}>
        {shownCount === 0 ? (
          <text x={VB_W / 2} y={VB_H / 2} className={styles.empty} textAnchor="middle">empty tree</text>
        ) : (
          <>
            {edges.map(([p, c]) => {
              const a = pos.get(p)
              const b = pos.get(c)
              return <line key={`${p}-${c}`} x1={cx(a.x)} y1={cy(a.depth)} x2={cx(b.x)} y2={cy(b.depth)} stroke={LINE} strokeWidth={1.5} />
            })}
            {[...pos.entries()].map(([value, p]) => {
              const st = nodeState(value)
              const pending = st === 'pending'
              const target = st === 'target'
              return (
                <g key={value} className={styles.node} opacity={pending ? 0.4 : 1} data-state={st}>
                  <circle
                    cx={cx(p.x)}
                    cy={cy(p.depth)}
                    r={R}
                    fill={NODE_FILL[pending ? 'base' : st]}
                    stroke={pending ? OK : NODE_STROKE[st]}
                    strokeWidth={st === 'base' ? 1.5 : 2}
                    strokeDasharray={pending || target ? '3 2' : undefined}
                  />
                  <text x={cx(p.x)} y={cy(p.depth) + 4} className={styles.nodeText} fill={NODE_TEXT[pending ? 'base' : st]} textAnchor="middle">{value}</text>
                </g>
              )
            })}
          </>
        )}
      </svg>

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: '#ffffff', borderColor: BLUE_SOFT }} />
          default
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: ACCENT_SOFT, borderColor: ACCENT }} />
          visited
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: ACCENT_SOFT, borderColor: ACCENT, borderStyle: 'dashed' }} />
          to delete
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: OK, borderColor: OK }} />
          found / inserted / moved / read
        </span>
      </div>

      <p className={shared.caption}>
        Every walk, the delete repairs, the in-order list, and all four readouts are computed live from the real tree.
        Height counts levels. The tree holds distinct values and refuses a duplicate. It is kept small so its shape
        is easy to see; real trees hold far more, and real systems often use self-balancing trees to stay short.
      </p>
    </Figure>
  )
}
