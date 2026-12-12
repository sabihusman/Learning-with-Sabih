'use client'

import { useState } from 'react'
import Figure from './Figure'
import {
  EXAMPLE,
  INITIAL,
  RATES,
  PARAMS,
  PARAM_IDS,
  paramById,
  getParam,
  forward,
  loss,
  gradient,
  gradientFactors,
  nudgeEffect,
  updatedValue,
  applyUpdates,
} from './gradientStepData'
import { INK, FADE, ACCENT, RULE, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './GradientStepViz.module.css'

const f3 = (x) => x.toFixed(3)
const f2 = (x) => x.toFixed(2)

// ── Diagram geometry ──────────────────────────────────────────────────────────
const VB_W = 520
const VB_H = 250
const R = 21
const INPUT_X = 70
const HIDDEN_X = 262
const OUTPUT_X = 430
const ROW_Y = [66, 176]
const OUT_Y = 121
const along = (a, b, t) => [r2(a[0] + (b[0] - a[0]) * t), r2(a[1] + (b[1] - a[1]) * t)]

// Where each adjustable number is drawn. Weights are edges with their value written
// on them; biases are badges under the neuron they belong to.
function place(p) {
  if (p.kind === 'bias') {
    const [x, y] = p.layer === 'output' ? [OUTPUT_X, OUT_Y] : [HIDDEN_X, ROW_Y[p.j]]
    return { badge: [x, y + R + 17] }
  }
  const from = p.layer === 'output' ? [HIDDEN_X + R, ROW_Y[p.j]] : [INPUT_X + R, ROW_Y[p.i]]
  const to = p.layer === 'output' ? [OUTPUT_X - R, OUT_Y] : [HIDDEN_X - R, ROW_Y[p.j]]
  // labels sit near the start of each edge, where crossing edges are still apart
  return { from, to, badge: along(from, to, p.layer === 'output' ? 0.45 : 0.24) }
}

function Neuron({ x, y, name, value }) {
  return (
    <g>
      <circle cx={x} cy={y} r={R} fill="#ffffff" stroke={INK} strokeWidth={1.3} />
      <text x={x} y={y - R - 6} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle">{name}</text>
      <text x={x} y={y + 4} fontSize={11.5} fill={INK} fontFamily={MONO} textAnchor="middle">{value}</text>
    </g>
  )
}

function Diagram({ net, selected, onSelect }) {
  const { h, yhat } = forward(net)
  return (
    <svg role="group" viewBox={`0 0 ${VB_W} ${VB_H}`} style={{ width: '100%', maxWidth: 560, minWidth: 380, height: 'auto', display: 'block', margin: '0 auto' }} aria-label="A network with two inputs, two hidden neurons and one output. Each connection shows its weight and each neuron its bias. Select any of them to see its gradient.">
      {PARAMS.map((p) => {
        const at = place(p)
        const on = p.id === selected
        const value = getParam(net, p.id)
        const text = p.kind === 'bias' ? `bias ${f2(value)}` : f2(value)
        const w = p.kind === 'bias' ? 66 : 42
        return (
          <g
            key={p.id}
            className={styles.param}
            data-param={p.id}
            data-on={on ? 'yes' : 'no'}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`${p.label}, ${f2(value)}`}
            onClick={() => onSelect(p.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelect(p.id)
              }
            }}
          >
            {at.from && (
              <>
                <line x1={at.from[0]} y1={at.from[1]} x2={at.to[0]} y2={at.to[1]} stroke="transparent" strokeWidth={14} />
                <line x1={at.from[0]} y1={at.from[1]} x2={at.to[0]} y2={at.to[1]} stroke={on ? ACCENT : INK} strokeWidth={on ? 3 : r2(1 + Math.min(Math.abs(value), 1.5) * 1.6)} opacity={on ? 1 : 0.75} />
              </>
            )}
            <rect x={at.badge[0] - w / 2} y={at.badge[1] - 10} width={w} height={20} rx={5} fill={on ? '#fbecea' : '#ffffff'} stroke={on ? ACCENT : RULE} strokeWidth={on ? 2 : 1} />
            <text x={at.badge[0]} y={at.badge[1] + 4} fontSize={11} fontWeight={on ? 700 : 400} fill={INK} fontFamily={MONO} textAnchor="middle">{text}</text>
          </g>
        )
      })}

      <Neuron x={INPUT_X} y={ROW_Y[0]} name="x1" value={f2(EXAMPLE.x[0])} />
      <Neuron x={INPUT_X} y={ROW_Y[1]} name="x2" value={f2(EXAMPLE.x[1])} />
      <Neuron x={HIDDEN_X} y={ROW_Y[0]} name="h1" value={f3(h[0])} />
      <Neuron x={HIDDEN_X} y={ROW_Y[1]} name="h2" value={f3(h[1])} />
      <Neuron x={OUTPUT_X} y={OUT_Y} name="prediction" value={f3(yhat)} />
      <text x={OUTPUT_X + R + 10} y={OUT_Y + 4} fontSize={11} fill={FADE} fontFamily={MONO}>target {EXAMPLE.y}</text>
    </svg>
  )
}

export default function GradientStepViz() {
  const [net, setNet] = useState(INITIAL)
  const [selected, setSelected] = useState('v2')
  const [rate, setRate] = useState(0.5)
  const [applied, setApplied] = useState(0)

  const p = paramById(selected)
  const value = getParam(net, selected)
  const grad = gradient(net, selected)
  const factors = gradientFactors(net, selected)
  const next = updatedValue(net, selected, rate)
  const lossNow = loss(net)
  const nudge = nudgeEffect(net, selected)
  const { yhat } = forward(net)

  const apply = (ids) => {
    setNet((current) => applyUpdates(current, ids, rate))
    setApplied((n) => n + 1)
  }
  const startOver = () => {
    setNet(INITIAL)
    setApplied(0)
  }

  const controls = [
    { label: 'Apply this update', onClick: () => apply([selected]), variant: 'primary' },
    { label: 'Apply all nine', onClick: () => apply(PARAM_IDS) },
    { label: 'Start over', onClick: startOver, disabled: applied === 0 },
  ]

  const direction = grad < 0 ? 'Raising' : 'Lowering'
  const status = `${direction} "${p.label}" would lower the loss (its gradient is ${f3(grad)}), so the update moves it from ${f3(value)} to ${f3(next)}.`

  const readouts = [
    { label: 'prediction', value: `${f3(yhat)} (target ${EXAMPLE.y})` },
    { label: 'loss on this example', value: f3(lossNow) },
    { label: 'selected', value: p.label },
    { label: 'its gradient', value: f3(grad) },
    { label: 'updates applied', value: applied },
  ]

  return (
    <Figure
      eyebrow="Deep learning"
      title="One weight, one update"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Click a weight or a bias in the diagram and read how its gradient is built. Predict which way the update will move it, then press Apply this update and watch the loss. Press Start over, then Apply all nine, and compare. Then try each learning rate."
    >
      <div className={shared.group} role="group" aria-label="Learning rate">
        <span className={shared.groupLabel}>learning rate</span>
        {RATES.map((r) => (
          <button key={r} type="button" className={shared.btn} aria-pressed={r === rate} onClick={() => setRate(r)}>{r}</button>
        ))}
      </div>

      <div className={shared.scroll}>
        <Diagram net={net} selected={selected} onSelect={setSelected} />
      </div>

      <div className={styles.panel} data-selected={selected}>
        <p className={styles.panelTitle}>{p.label}</p>
        <dl className={styles.steps}>
          <div className={styles.step}>
            <dt>1. Gradient</dt>
            <dd>
              {factors.map((f, k) => (
                <span key={f.label} className={styles.factor}>
                  {k > 0 && <span className={styles.times}>×</span>}
                  <span className={styles.factorValue}>{f3(f.value)}</span>
                  <span className={styles.factorLabel}>{f.label}</span>
                </span>
              ))}
              <span className={styles.result}>= {f3(grad)}</span>
            </dd>
          </div>
          <div className={styles.step}>
            <dt>2. Update</dt>
            <dd>
              <span className={styles.rule}>new value = value - learning rate × gradient</span>
              <span className={styles.result} data-testid="update-line">
                {f3(value)} - {rate} × ({f3(grad)}) = {f3(next)}
              </span>
            </dd>
          </div>
          <div className={styles.step}>
            <dt>3. Check</dt>
            <dd>
              <span className={styles.rule}>
                Raise this number by 0.01 and the loss changes by {nudge.toFixed(4)}. The gradient predicts {(grad * 0.01).toFixed(4)}.
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <p className={shared.caption}>
        One training example, with inputs {f2(EXAMPLE.x[0])} and {f2(EXAMPLE.x[1])} and target {EXAMPLE.y}. The starting
        weights and biases are set by hand; every other number is computed. The loss is cross-entropy, here -ln of the
        prediction. Hidden neurons use tanh and the output uses a sigmoid. Real training averages the gradient over
        many examples before each update.
      </p>
    </Figure>
  )
}
