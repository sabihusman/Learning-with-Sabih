'use client'

import { useRef, useState } from 'react'
import Figure from './Figure'
import { PRESETS, RANGE, angleDegrees, clampCell, cosine, dot, magnitude } from './vectorsData'
import { ACCENT, BLUE, FADE, INK, MONO, RULE } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './VectorsViz.module.css'

const SIZE = 360
const UNIT = SIZE / (2 * RANGE + 1)
const C = SIZE / 2
const px = ([x, y]) => [r2(C + x * UNIT), r2(C - y * UNIT)]
const KEYS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
const COLOR = { a: ACCENT, b: BLUE }
const fmt = (x, d = 2) => (x === null ? 'undefined' : x.toFixed(d))
const vec = (v) => `(${v[0]}, ${v[1]})`

function sameVec(u, v) {
  return u[0] === v[0] && u[1] === v[1]
}

export default function VectorsViz() {
  const [vecs, setVecs] = useState({ a: [3, 4], b: [4, 3] })
  const [drag, setDrag] = useState(null)
  const svgRef = useRef(null)
  const { a, b } = vecs

  const d = dot(a, b)
  const ma = magnitude(a)
  const mb = magnitude(b)
  const cos = cosine(a, b)
  const ang = angleDegrees(a, b)

  const move = (id, v) => setVecs((s) => ({ ...s, [id]: v }))
  const toCell = (ev) => {
    const pt = svgRef.current.createSVGPoint()
    pt.x = ev.clientX
    pt.y = ev.clientY
    const p = pt.matrixTransform(svgRef.current.getScreenCTM().inverse())
    return [clampCell((p.x - C) / UNIT), clampCell((C - p.y) / UNIT)]
  }
  const onKey = (id) => (ev) => {
    const k = KEYS[ev.key]
    if (!k) return
    ev.preventDefault()
    const v = vecs[id]
    move(id, [clampCell(v[0] + k[0]), clampCell(v[1] + k[1])])
  }

  const status =
    cos === null
      ? 'One vector is all zeros, so it has no direction and the cosine is undefined.'
      : `a · b = ${d}. The lengths are ${fmt(ma)} and ${fmt(mb)}, so the cosine similarity is ${fmt(cos, 3)} and the angle between them is ${fmt(ang, 1)}°.`

  const readouts = [
    { label: 'a', value: vec(a) },
    { label: 'b', value: vec(b) },
    { label: 'a · b', value: String(d) },
    { label: '|a| and |b|', value: `${fmt(ma)} and ${fmt(mb)}` },
    { label: 'cosine similarity', value: fmt(cos, 3) },
    { label: 'angle', value: ang === null ? 'undefined' : `${fmt(ang, 1)}°` },
  ]

  // an arc from a's direction to b's, at radius 2 grid units
  let arc = null
  if (cos !== null && ang > 0.5) {
    const ta = Math.atan2(a[1], a[0])
    const tb = Math.atan2(b[1], b[0])
    let delta = tb - ta
    while (delta > Math.PI) delta -= 2 * Math.PI
    while (delta < -Math.PI) delta += 2 * Math.PI
    const r = 2
    const [x1, y1] = px([r * Math.cos(ta), r * Math.sin(ta)])
    const [x2, y2] = px([r * Math.cos(ta + delta), r * Math.sin(ta + delta)])
    arc = `M ${x1} ${y1} A ${r2(r * UNIT)} ${r2(r * UNIT)} 0 0 ${delta > 0 ? 0 : 1} ${x2} ${y2}`
  }

  const ticks = []
  for (let i = -RANGE; i <= RANGE; i += 1) ticks.push(i)

  return (
    <Figure
      eyebrow="Vectors"
      title="Two vectors, one number"
      status={status}
      readouts={readouts}
      tryThis="Drag the tip of a or b, or click one and use the arrow keys. Turn b until the dot product is 0, then point it opposite to a. Last, try b twice as long: what happens to the dot product, and to the cosine?"
    >
      <div className={shared.group} role="group" aria-label="Try a pair">
        <span className={shared.groupLabel}>try</span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={shared.btn}
            aria-pressed={sameVec(p.a, a) && sameVec(p.b, b)}
            onClick={() => setVecs({ a: p.a, b: p.b })}
          >
            {p.label}
          </button>
        ))}
      </div>

      <svg
        ref={svgRef}
        role="img"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className={styles.plot}
        aria-label={`Vectors a = ${vec(a)} and b = ${vec(b)} drawn from the origin. ${status}`}
        onPointerMove={(ev) => drag && move(drag, toCell(ev))}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        <defs>
          {['a', 'b'].map((id) => (
            <marker key={id} id={`vec-head-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={COLOR[id]} />
            </marker>
          ))}
        </defs>
        {ticks.map((i) => {
          const [gx] = px([i, 0])
          const [, gy] = px([0, i])
          return (
            <g key={i} stroke={i === 0 ? FADE : RULE} strokeWidth={i === 0 ? 1.2 : 0.6}>
              <line x1={gx} y1={r2(UNIT / 2)} x2={gx} y2={r2(SIZE - UNIT / 2)} />
              <line x1={r2(UNIT / 2)} y1={gy} x2={r2(SIZE - UNIT / 2)} y2={gy} />
            </g>
          )
        })}
        {arc && <path d={arc} fill="none" stroke={INK} strokeWidth={1.2} data-testid="angle-arc" />}
        {['a', 'b'].map((id) => {
          const [x, y] = px(vecs[id])
          const zero = vecs[id][0] === 0 && vecs[id][1] === 0
          return (
            <g key={id}>
              {!zero && <line x1={C} y1={C} x2={x} y2={y} stroke={COLOR[id]} strokeWidth={3} markerEnd={`url(#vec-head-${id})`} />}
              <circle
                cx={x}
                cy={y}
                r={11}
                fill={COLOR[id]}
                fillOpacity={0.18}
                stroke={COLOR[id]}
                className={styles.handle}
                tabIndex={0}
                role="button"
                aria-label={`Vector ${id}, now ${vec(vecs[id])}. Drag, or use the arrow keys.`}
                data-testid={`handle-${id}`}
                onPointerDown={(ev) => {
                  ev.currentTarget.setPointerCapture?.(ev.pointerId)
                  setDrag(id)
                }}
                onKeyDown={onKey(id)}
              />
              <text x={r2(x + 12)} y={r2(y - 10)} fontFamily={MONO} fontSize={14} fontWeight={700} fill={COLOR[id]} pointerEvents="none">
                {id}
              </text>
            </g>
          )
        })}
      </svg>

      <p className={styles.sum} data-testid="dot-line">
        a · b = {a[0]} × {b[0]} + {a[1]} × {b[1]} = {d}
        <br />
        cosine = {d} / ({fmt(ma)} × {fmt(mb)}) = {fmt(cos, 3)}
      </p>

      <p className={shared.caption}>
        The grid runs from -{RANGE} to {RANGE}, and both vectors start at the origin. Entries are whole numbers so the
        arithmetic can be checked by hand; the formulas are the same for vectors with any number of entries. The angle is
        the arccosine of the cosine similarity.
      </p>
    </Figure>
  )
}
