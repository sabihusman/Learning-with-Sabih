'use client'

import { useState } from 'react'
import Figure from './Figure'
import { LOSSES, P_MAX, P_MIN, PRESETS, gradient, loss, stepsToRight } from './lossData'
import { FADE, BLUE, AMBER, OK, RULE, INK, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './LossFunctionsViz.module.css'

const COLOR = { squared: BLUE, cross: AMBER, hinge: OK }
const DASH = { squared: undefined, cross: '6 3', hinge: '2 3' }
const f3 = (x) => x.toFixed(3)

const W = 520
const H = 190
const L = 40
const R = 12
const T = 10
const B = 30
const px = (p) => r2(L + p * (W - L - R))
const ps = Array.from({ length: 99 }, (_, i) => (i + 1) / 100)

function Chart({ title, yMax, ticks, value, p, testid }) {
  const py = (v) => r2(T + (1 - Math.min(v, yMax) / yMax) * (H - T - B))
  return (
    <>
      <p className={styles.label}>{title}</p>
      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${W} ${H}`} data-testid={testid} style={{ width: '100%', maxWidth: 560, minWidth: 360, height: 'auto', display: 'block', margin: '0 auto' }} aria-label={`${title}, for each loss, against the predicted probability of yes.`}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={L} y1={py(v)} x2={W - R} y2={py(v)} stroke={RULE} />
              <text x={L - 6} y={py(v) + 3.5} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="end">{v}</text>
            </g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <text key={v} x={px(v)} y={H - 12} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="middle">{v}</text>
          ))}
          <line x1={px(p)} y1={T} x2={px(p)} y2={H - B} stroke={INK} strokeDasharray="2 3" opacity={0.5} />
          {LOSSES.map((l) => (
            <g key={l.id} data-curve={l.id}>
              <path d={ps.map((q, i) => `${i === 0 ? 'M' : 'L'}${px(q)},${py(value(l.id, q))}`).join(' ')} fill="none" stroke={COLOR[l.id]} strokeWidth={2} strokeDasharray={DASH[l.id]} />
              <circle cx={px(p)} cy={py(value(l.id, p))} r={4} fill={COLOR[l.id]} />
            </g>
          ))}
        </svg>
      </div>
    </>
  )
}

export default function LossFunctionsViz() {
  const [p, setP] = useState(0.6)

  const rows = LOSSES.map((l) => ({ ...l, loss: loss(l.id, p, 1), push: Math.abs(gradient(l.id, p, 1)), steps: stepsToRight(l.id, p) }))
  const verdict = p > 0.5 ? 'right' : 'wrong'
  const status = `The answer is yes and the model gives it ${p.toFixed(2)}, so it is ${verdict}. Cross-entropy charges ${f3(rows[1].loss)} and pushes with ${f3(rows[1].push)}; squared error charges ${f3(rows[0].loss)} and pushes with ${f3(rows[0].push)}.`

  const readouts = [
    { label: 'predicted probability of yes', value: p.toFixed(2) },
    { label: 'the true answer', value: 'yes' },
    ...rows.map((r) => ({ label: `${r.label.toLowerCase()} loss`, value: f3(r.loss) })),
  ]

  return (
    <Figure
      eyebrow="Training"
      title="Three ways to score a wrong answer"
      status={status}
      readouts={readouts}
      tryThis="Drag the prediction from confident and right down to confident and wrong, watching both charts. Where does squared error stop growing, and where does its push fade? Then read the steps each loss needs to correct the confident wrong answer."
    >
      <div className={shared.group} role="group" aria-label="Preset predictions">
        <span className={shared.groupLabel}>try</span>
        {PRESETS.map((q) => (
          <button key={q.id} type="button" className={shared.btn} aria-pressed={Math.abs(q.p - p) < 1e-9} onClick={() => setP(q.p)}>
            {q.label}
          </button>
        ))}
      </div>
      <div className={shared.group}>
        <label htmlFor="loss-p" className={shared.groupLabel}>probability of yes</label>
        <input id="loss-p" className={shared.slider} type="range" min={P_MIN} max={P_MAX} step={0.01} value={p} onChange={(e) => setP(Number(e.target.value))} />
        <span className={styles.value}>{p.toFixed(2)}</span>
      </div>

      <Chart title="loss, when the answer is yes" yMax={5} ticks={[0, 1, 2, 3, 4, 5]} value={(id, q) => loss(id, q, 1)} p={p} testid="loss-chart" />
      <Chart title="push on the score, how hard training corrects it" yMax={1.05} ticks={[0, 0.25, 0.5, 0.75, 1]} value={(id, q) => Math.abs(gradient(id, q, 1))} p={p} testid="push-chart" />

      <div className={shared.legend}>
        {LOSSES.map((l) => (
          <span key={l.id} className={shared.legendItem}>
            <span className={shared.swatch} style={{ background: COLOR[l.id], borderColor: COLOR[l.id] }} />
            <span>{l.label}</span>
          </span>
        ))}
      </div>

      <div className={shared.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">loss</th>
              <th scope="col">charge</th>
              <th scope="col">push</th>
              <th scope="col">steps to get it right</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-loss={r.id}>
                <td>{r.label}</td>
                <td>{f3(r.loss)}</td>
                <td>{f3(r.push)}</td>
                <td>{r.steps === 0 ? 'already right' : r.steps}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={shared.caption}>
        One prediction whose true answer is yes. Squared error is (1 - p) squared, cross-entropy is -ln p, and hinge is
        max(0, 1 - z), where z is the model&apos;s score before the sigmoid turns it into p. Push is the size of each
        loss&apos;s gradient with respect to that score. Steps to get it right counts gradient steps of size 1 on the
        score alone, for this one example, until p passes one half.
      </p>
    </Figure>
  )
}
