'use client'

import { useState } from 'react'
import Figure from './Figure'
import { PRESETS, canMultiply, cost, multiply, partial, shape, steps } from './matmulData'
import { ACCENT, ACCENT_SOFT, BLUE_BG, FADE, INK, MONO, RULE } from './vizPalette'
import shared from './vizShared.module.css'

const CELL = 40
const GAP = 34
const PAD_TOP = 28

function Matrix({ M, x, y, name, rows, cols, hot, testId }) {
  const [m, n] = [M.length, M[0].length]
  return (
    <g data-testid={testId}>
      <text x={x + (n * CELL) / 2} y={y - 10} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={700} fill={INK}>
        {name}
      </text>
      {M.map((row, i) =>
        row.map((v, j) => {
          const inLine = rows?.includes(i) || cols?.includes(j)
          const isHot = hot?.[0] === i && hot?.[1] === j
          let fill = '#ffffff'
          if (inLine) fill = BLUE_BG
          if (isHot) fill = ACCENT_SOFT
          return (
            <g key={`${i}-${j}`}>
              <rect x={x + j * CELL} y={y + i * CELL} width={CELL} height={CELL} fill={fill} stroke={isHot ? ACCENT : RULE} strokeWidth={isHot ? 2 : 1} />
              <text x={x + j * CELL + CELL / 2} y={y + i * CELL + CELL / 2 + 5} textAnchor="middle" fontFamily={MONO} fontSize={v !== null && String(v).length > 2 ? 12 : 14} fill={v === null ? FADE : INK}>
                {v === null ? '·' : v}
              </text>
            </g>
          )
        }),
      )}
      <text x={x + (n * CELL) / 2} y={y + m * CELL + 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={FADE}>
        {m} × {n}
      </text>
    </g>
  )
}

export default function MatmulViz() {
  const [presetId, setPresetId] = useState(PRESETS[0].id)
  const [t, setT] = useState(0)
  const { A, B } = PRESETS.find((p) => p.id === presetId)
  const [m, n] = shape(A)
  const [n2, p] = shape(B)
  const ok = canMultiply(A, B)
  const all = steps(A, B)
  const total = all.length
  const { C, current } = partial(A, B, t)
  const c = cost(m, n, p)

  const choose = (id) => {
    setPresetId(id)
    setT(0)
  }
  // jump to the end of the entry in progress (or of the next one)
  const finishEntry = () => setT((s) => Math.min(total, (Math.floor(s / n) + 1) * n))

  let status
  if (!ok) status = `Cannot multiply: a row of A has ${n} entries but a column of B has ${n2}, so there is no dot product to take. The inner sizes, ${n} and ${n2}, must match.`
  else if (!current) status = `A is ${m} × ${n} and B is ${n} × ${p}, so the result is ${m} × ${p}. Each entry is a row of A times a column of B. Step to start.`
  else {
    const { i, j, k } = current
    const terms = Array.from({ length: k + 1 }, (_, q) => `${A[i][q]} × ${B[q][j]}`).join(' + ')
    status = `Entry (${i + 1}, ${j + 1}): row ${i + 1} of A times column ${j + 1} of B. So far ${terms} = ${C[i][j]}${k === n - 1 ? ', done.' : '.'}`
  }

  const controls = [
    { label: 'Step', onClick: () => setT((s) => Math.min(total, s + 1)), variant: 'primary', disabled: !ok || t >= total },
    { label: 'Finish entry', onClick: finishEntry, disabled: !ok || t >= total },
    { label: 'Reset', onClick: () => setT(0), disabled: t === 0 },
  ]

  const readouts = [
    { label: 'shapes', value: `${m} × ${n} times ${n2} × ${p}` },
    { label: 'result', value: ok ? `${m} × ${p}` : 'none: inner sizes differ' },
    { label: 'multiplications', value: ok ? `${t} of ${c.multiplications}` : 'none' },
    { label: 'additions in total', value: ok ? String(c.additions) : 'none' },
  ]

  const xA = 10
  const xB = xA + n * CELL + GAP
  const xC = xB + p * CELL + GAP
  const W = xC + (ok ? p : 2) * CELL + 10
  const H = PAD_TOP + Math.max(m, n2) * CELL + 30
  const midY = PAD_TOP + (Math.min(m, n2) * CELL) / 2 + 6
  const hotA = current ? [current.i, current.k] : null
  const hotB = current ? [current.k, current.j] : null

  return (
    <Figure
      eyebrow="Matrices"
      title="Rows times columns"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through the first entry and watch one row of A pair up with one column of B. Finish the rest a whole entry at a time, and count the multiplications. Then swap the order of the matrices, and last try two matrices whose inner sizes do not match."
    >
      <div className={shared.group} role="group" aria-label="Choose the shapes">
        <span className={shared.groupLabel}>shapes</span>
        {PRESETS.map((pr) => (
          <button key={pr.id} type="button" className={shared.btn} aria-pressed={pr.id === presetId} onClick={() => choose(pr.id)}>
            {pr.label}
          </button>
        ))}
      </div>
      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: W * 1.25, minWidth: Math.min(W, 340), height: 'auto', display: 'block', margin: '1rem auto 0' }} aria-label={`Matrix A, ${m} by ${n}, times matrix B, ${n2} by ${p}. ${status}`}>
          <Matrix M={A} x={xA} y={PAD_TOP} name="A" rows={current ? [current.i] : null} hot={hotA} testId="matrix-A" />
          <text x={xB - GAP / 2} y={midY} textAnchor="middle" fontSize={18} fill={FADE}>
            ×
          </text>
          <Matrix M={B} x={xB} y={PAD_TOP} name="B" cols={current ? [current.j] : null} hot={hotB} testId="matrix-B" />
          <text x={xC - GAP / 2} y={midY} textAnchor="middle" fontSize={18} fill={ok ? FADE : ACCENT}>
            {ok ? '=' : '≠'}
          </text>
          {ok ? (
            <Matrix M={C} x={xC} y={PAD_TOP} name="A B" hot={current ? [current.i, current.j] : null} testId="matrix-C" />
          ) : (
            <text x={xC} y={midY} fontFamily={MONO} fontSize={12} fill={ACCENT} data-testid="mismatch">
              {n} ≠ {n2}
            </text>
          )}
          {!ok && (
            <g stroke={ACCENT} strokeWidth={2} fill="none">
              <rect x={xA + (n - 1) * CELL} y={PAD_TOP + m * CELL + 4} width={CELL} height={20} rx={4} />
              <rect x={xB} y={PAD_TOP + n2 * CELL + 4} width={CELL} height={20} rx={4} />
            </g>
          )}
        </svg>
      </div>
      <p className={shared.caption}>
        Light blue marks the row of A and the column of B in use; the red-outlined cells are the pair being multiplied. A dot in the
        result is an entry not yet started. Counts are for the plain method, one multiplication for every row, column and
        inner index: m × n × p in all.
      </p>
    </Figure>
  )
}
