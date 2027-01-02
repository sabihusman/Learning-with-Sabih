'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import styles from './IndexViz.module.css'
import shared from './vizShared.module.css'
import { INK, FADE, OK, AMBER, AMBER_TEXT, AMBER_STROKE, AMBER_BG, MUTED_BG, LINE, PANEL, RULE, MONO } from './vizPalette'
import { ROWS, INDEX, N, QUERIES, LEAVES, LEAF_SIZE, ROOT_KEYS, buildFrames, queryLabel, querySql } from './indexData'

const PLAY_MS = 700

// ── SVG geometry ────────────────────────────────────────────────────────────────
const PADX = 8
const PADT = 12
const HEAD_H = 22
const ROW_H = 24
const BAR = 3
const ID_W = 34
const SCORE_W = 58
const TABLE_W = ID_W + SCORE_W
const GAP = 30
const IX_SCORE_W = 50
const IX_ARROW_W = 48
const INDEX_W = IX_SCORE_W + IX_ARROW_W
const TABLE_X = PADX + BAR
const INDEX_X = TABLE_X + TABLE_W + GAP
const VB_H = PADT + HEAD_H + N * ROW_H + PADT
// The root of the tree sits to the right of the leaves, with one pointer per leaf.
const ROOT_GAP = 44
const ROOT_W = 40
const ROOT_KEY_H = 26
const ROOT_X = INDEX_X + INDEX_W + ROOT_GAP
// One viewBox width whether or not the index is shown: the index's space is
// reserved when it is hidden, so toggling the index never reflows the card.
const VB_W = ROOT_X + ROOT_W + PADX
const rowY = (i) => PADT + HEAD_H + i * ROW_H
const ROOT_TOP = PADT + HEAD_H + (N * ROW_H - ROOT_KEYS.length * ROOT_KEY_H) / 2
const leafTop = (k) => rowY(k * LEAF_SIZE)
const leafMidY = (k) => leafTop(k) + (LEAVES[k].length * ROW_H - 2) / 2
const pointerY = (k) => ROOT_TOP + k * ROOT_KEY_H

// Shared palette: OK marks a match, the amber family marks the cursor / the binary
// search's current middle (an in-between state), the muted family marks rows the
// strategy has passed or ruled out.

// classify a physical-table row for the current frame
function tableKind(rowIndex, rowId, f) {
  if (!f) return 'idle'
  const matched = f.matched.includes(rowId)
  if (f.mode === 'scan') {
    if (rowIndex === f.cursor) return 'cursor'
    if (matched) return 'match'
    if (rowIndex < f.cursor) return 'seen'
    return 'idle'
  }
  // index mode: the table just lights up the matched rows, dim otherwise
  return matched ? 'match' : 'dim'
}

// classify a leaf entry for the current frame
function indexKind(pos, f) {
  if (!f) return 'active'
  if (f.phase === 'root') return 'active'
  const inLeaf = Math.floor(pos / LEAF_SIZE) === f.child
  if (f.matched.includes(INDEX[pos].id)) return 'match'
  if (f.phase === 'leaf' || f.phase === 'link') return inLeaf ? 'mid' : 'dim'
  if ((f.phase === 'walk' || f.phase === 'stop') && pos === f.pos) return 'cursor'
  return 'dim'
}

const fillFor = (k) => (k === 'match' ? OK : k === 'cursor' || k === 'mid' ? AMBER_BG : k === 'elim' || k === 'seen' || k === 'dim' ? MUTED_BG : PANEL)
const strokeFor = (k) => (k === 'match' ? OK : k === 'cursor' || k === 'mid' ? AMBER_STROKE : RULE)
const textFor = (k) => (k === 'match' ? '#ffffff' : k === 'elim' || k === 'seen' || k === 'dim' ? FADE : INK)

export default function IndexViz() {
  const [query, setQuery] = useState(QUERIES[0])
  const [indexed, setIndexed] = useState(false)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => buildFrames(query, indexed), [query, indexed])
  const total = frames.length
  const done = step >= total
  const f = step > 0 ? frames[step - 1] : null
  const isPlaying = playing && !done

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(total, s + 1)))

  const onStep = () => setStep((s) => Math.min(total, s + 1))
  const reset = () => {
    setPlaying(false)
    setStep(0)
  }
  const setIndex = (v) => {
    setPlaying(false)
    setStep(0)
    setIndexed(v)
  }
  const chooseQuery = (q) => {
    setPlaying(false)
    setStep(0)
    setQuery(q)
  }
  const clickRow = (row) => chooseQuery({ id: `row-${row.id}`, type: 'eq', value: row.score, label: `score = ${row.score}` })

  const examined = f ? f.examined : 0
  const matchCount = f ? f.matched.length : 0

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'table rows read', value: examined },
    { label: 'index nodes read', value: f ? f.nodesRead : 0 },
    { label: 'matches', value: matchCount },
    { label: 'total rows', value: N },
  ]

  const status = f
    ? f.status
    : indexed
      ? `Index on: look up "${queryLabel(query)}" through the tree. Step or play.`
      : `No index: full scan for "${queryLabel(query)}". Step or play to check every row.`

  return (
    <Figure
      eyebrow="Indexing"
      title="How an index turns a full scan into a jump"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Run score = 44 with the index off and count the table rows read. Turn the index on and run it again: which index nodes are read, and how many table rows? Then try a range query and watch what happens at the end of a leaf."
    >
      <div className={styles.controls}>
        <div className={styles.line}>
          <span className={shared.groupLabel}>index</span>
          <button type="button" className={shared.btn} aria-pressed={indexed} onClick={() => setIndex(!indexed)}>
            {indexed ? 'on' : 'off'}
          </button>
        </div>
        <div className={styles.line}>
          <span className={shared.groupLabel}>query</span>
          <select className={shared.select} value={QUERIES.some((q) => q.id === query.id) ? query.id : 'custom'} onChange={(e) => chooseQuery(QUERIES.find((q) => q.id === e.target.value) || query)} aria-label="Query">
            {QUERIES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
            {!QUERIES.some((q) => q.id === query.id) && <option value="custom">{query.label}</option>}
          </select>
        </div>
      </div>

      <div className={styles.plotWrap}>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className={styles.svg}
          role="img"
          aria-label={`A ${N}-row users table in physical order on the left${indexed ? `, and a B+-tree index on the score column on the right: ${LEAVES.length} leaves holding the scores in order, and a root with one pointer to each leaf` : ''}. The current strategy highlights the rows, nodes and entries it reads.`}
        >
          {/* table panel */}
          <text x={TABLE_X} y={PADT + 8} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.04em">
            table (physical)
          </text>
          <text x={TABLE_X + 4} y={PADT + HEAD_H - 3} fontSize={8.5} fill={FADE} fontFamily={MONO}>
            id
          </text>
          <text x={TABLE_X + ID_W + 4} y={PADT + HEAD_H - 3} fontSize={8.5} fill={FADE} fontFamily={MONO}>
            score
          </text>
          {ROWS.map((row, i) => {
            const kind = tableKind(i, row.id, f)
            const y = rowY(i)
            return (
              <g key={row.id} onClick={() => clickRow(row)} style={{ cursor: 'pointer' }} className={styles.row}>
                {kind === 'cursor' && <rect x={PADX} y={y} width={BAR} height={ROW_H - 2} fill={AMBER} />}
                {kind === 'match' && <rect x={PADX} y={y} width={BAR} height={ROW_H - 2} fill={OK} />}
                <rect x={TABLE_X} y={y} width={TABLE_W} height={ROW_H - 2} rx={2} fill={fillFor(kind)} stroke={strokeFor(kind)} strokeWidth={kind === 'cursor' ? 1.6 : 1} />
                <text x={TABLE_X + 6} y={y + ROW_H / 2 + 2} fontSize={10.5} fill={textFor(kind)} fontFamily={MONO}>
                  {row.id}
                </text>
                <text x={TABLE_X + ID_W + 6} y={y + ROW_H / 2 + 2} fontSize={10.5} fill={textFor(kind)} fontFamily={MONO} fontWeight={700}>
                  {row.score}
                </text>
              </g>
            )
          })}

          {/* index panel; when the index is off its column stays reserved as an
              empty dashed slot so the toggle never shifts the layout */}
          {!indexed && (
            <rect
              x={INDEX_X}
              y={PADT + HEAD_H}
              width={ROOT_X + ROOT_W - INDEX_X}
              height={N * ROW_H - 2}
              rx={2}
              fill="none"
              stroke={LINE}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          )}
          {indexed && (
            <>
              <text x={INDEX_X} y={PADT + 8} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.04em">
                leaves (sorted, linked)
              </text>
              <text x={ROOT_X} y={PADT + 8} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.04em">
                root
              </text>
              <text x={INDEX_X + 4} y={PADT + HEAD_H - 3} fontSize={8.5} fill={FADE} fontFamily={MONO}>
                score
              </text>
              <text x={INDEX_X + IX_SCORE_W + 4} y={PADT + HEAD_H - 3} fontSize={8.5} fill={FADE} fontFamily={MONO}>
                {'→ row'}
              </text>
              {INDEX.map((e, p) => {
                const kind = indexKind(p, f)
                const y = rowY(p)
                return (
                  <g key={p}>
                    <rect x={INDEX_X} y={y} width={INDEX_W} height={ROW_H - 2} rx={2} fill={fillFor(kind)} stroke={strokeFor(kind)} strokeWidth={kind === 'mid' || kind === 'cursor' ? 1.6 : 1} />
                    <text x={INDEX_X + 6} y={y + ROW_H / 2 + 2} fontSize={10.5} fill={textFor(kind)} fontFamily={MONO} fontWeight={700}>
                      {e.score}
                    </text>
                    <text x={INDEX_X + IX_SCORE_W + 6} y={y + ROW_H / 2 + 2} fontSize={9.5} fill={kind === 'match' ? '#ffffff' : FADE} fontFamily={MONO}>
                      {`→ ${e.id}`}
                    </text>
                  </g>
                )
              })}

              {/* one outline per leaf, a link from each leaf to the next, the root, and
                  the root's pointers */}
              {LEAVES.map((leaf, k) => {
                const current = f && f.mode === 'index' && f.phase !== 'root' && f.child === k
                return (
                  <g key={`leaf-${k}`} data-leaf={k} data-current={current ? 'yes' : 'no'}>
                    <rect x={INDEX_X - 3} y={leafTop(k) - 2} width={INDEX_W + 6} height={leaf.length * ROW_H + 2} rx={4} fill="none" stroke={current ? AMBER_STROKE : FADE} strokeWidth={current ? 2 : 1} />
                    {k > 0 && (
                      <text x={INDEX_X - 9} y={leafTop(k) + 3} fontSize={11} fill={f && f.phase === 'link' && f.child === k ? AMBER_TEXT : FADE} fontFamily={MONO} textAnchor="middle">
                        ↓
                      </text>
                    )}
                    <line
                      data-pointer={k}
                      x1={ROOT_X}
                      y1={pointerY(k)}
                      x2={INDEX_X + INDEX_W + 4}
                      y2={leafMidY(k)}
                      stroke={f && f.mode === 'index' && f.rootChild === k ? AMBER_STROKE : LINE}
                      strokeWidth={f && f.mode === 'index' && f.rootChild === k ? 2 : 1}
                    />
                  </g>
                )
              })}
              <g data-root={f && f.phase === 'root' ? 'current' : 'idle'}>
                <rect x={ROOT_X} y={ROOT_TOP} width={ROOT_W} height={ROOT_KEYS.length * ROOT_KEY_H} rx={4} fill={f && f.phase === 'root' ? AMBER_BG : PANEL} stroke={f && f.phase === 'root' ? AMBER_STROKE : FADE} strokeWidth={f && f.phase === 'root' ? 2 : 1} />
                {ROOT_KEYS.map((key, i) => (
                  <text key={key} x={ROOT_X + ROOT_W / 2} y={ROOT_TOP + i * ROOT_KEY_H + ROOT_KEY_H / 2 + 4} fontSize={10.5} fill={INK} fontFamily={MONO} fontWeight={700} textAnchor="middle">
                    {key}
                  </text>
                ))}
              </g>
            </>
          )}
        </svg>
      </div>

      <pre className={styles.sql}>{querySql(query)}</pre>

      <p className={shared.caption}>
        Both strategies run on this fixed {N}-row table, and every count is what the strategy read. The index is a
        B+-tree with {LEAF_SIZE} entries per leaf so that all of it fits on the page. A real one holds hundreds of
        entries per node; the next figure shows that scale.
      </p>
    </Figure>
  )
}
