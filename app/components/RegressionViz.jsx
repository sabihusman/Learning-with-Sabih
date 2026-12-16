'use client'

import { useState } from 'react'
import Figure from './Figure'
import { PRESETS, START, bestFit, gdStep, mse, run } from './regressionData'
import { ACCENT, BLUE, FADE, INK, MONO, RULE } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './RegressionViz.module.css'

const X_MAX = 9
const Y_MAX = 12
const UNIT = 36
const PAD = { left: 30, right: 10, top: 10, bottom: 26 }
const W = PAD.left + X_MAX * UNIT + PAD.right
const H = PAD.top + Y_MAX * UNIT * 0.75 + PAD.bottom
const sx = (x) => PAD.left + x * UNIT
const sy = (y) => PAD.top + (Y_MAX - y) * UNIT * 0.75

const f2 = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)
const f3 = (v) => v.toFixed(3)
const lineText = (w, b) => `y = ${f2(w)}x ${b < 0 ? '-' : '+'} ${f2(Math.abs(b))}`

export default function RegressionViz() {
  const [presetId, setPresetId] = useState(PRESETS[0].id)
  const [line, setLine] = useState(START)
  const [steps, setSteps] = useState(0)
  const { points } = PRESETS.find((p) => p.id === presetId)
  const best = bestFit(points)
  const bestErr = mse(points, best.w, best.b)
  const err = mse(points, line.w, line.b)
  const atBest = err - bestErr < 1e-4
  const exactBest = line.w === best.w && line.b === best.b

  const reset = () => {
    setLine(START)
    setSteps(0)
  }
  const choose = (id) => {
    setPresetId(id)
    reset()
  }
  const stepBy = (k) => {
    setLine((l) => (k === 1 ? gdStep(points, l.w, l.b) : run(points, k, l)))
    setSteps((s) => s + k)
  }
  const setW = (w) => {
    setLine((l) => ({ ...l, w }))
    setSteps(0)
  }
  const setB = (b) => {
    setLine((l) => ({ ...l, b }))
    setSteps(0)
  }

  let status
  if (exactBest) status = `This is the best line, ${lineText(best.w, best.b)}: no other line has a lower mean squared error than ${f3(bestErr)}.`
  else if (atBest) status = `Within 0.0001 of the best mean squared error, ${f3(bestErr)}. The line is ${lineText(line.w, line.b)}; the best line is ${lineText(best.w, best.b)}.`
  else if (steps > 0) status = `${steps} gradient descent steps from where the line started. The mean squared error is ${f3(err)}; the best possible is ${f3(bestErr)}.`
  else status = `The line is ${lineText(line.w, line.b)}. Its mean squared error is ${f3(err)}; the best possible is ${f3(bestErr)}. Step to fit it by gradient descent.`

  const controls = [
    { label: 'Step', onClick: () => stepBy(1), variant: 'primary' },
    { label: '100 steps', onClick: () => stepBy(100) },
    { label: 'Best line', onClick: () => { setLine({ w: best.w, b: best.b }); setSteps(0) }, disabled: exactBest },
    { label: 'Reset', onClick: reset, disabled: line.w === START.w && line.b === START.b && steps === 0 },
  ]

  const readouts = [
    { label: 'line', value: lineText(line.w, line.b) },
    { label: 'mean squared error', value: f3(err) },
    { label: 'best possible', value: f3(bestErr) },
    { label: 'steps', value: String(steps) },
  ]

  const res = points.map(([x, y]) => ({ x, y, fit: line.w * x + line.b }))
  const clampY = (y) => Math.max(-40, Math.min(Y_MAX + 40, y))

  return (
    <Figure
      eyebrow="Regression"
      title="Fit a line to eight points"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Move the sliders to place the line by eye and watch the mean squared error. Then reset and step: the first step tilts the line, and the rest slide it into place. Press Best line to compare. Last, switch to the outlier and see how far one point drags the best line."
    >
      <div className={shared.group} role="group" aria-label="Choose the points">
        <span className={shared.groupLabel}>points</span>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className={shared.btn} aria-pressed={p.id === presetId} onClick={() => choose(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className={styles.sliders}>
        <label className={styles.slider}>
          <span className={`${shared.groupLabel} ${styles.label}`}>slope w</span>
          <input className={shared.slider} type="range" min={-1} max={3} step={0.01} value={r2(line.w)} onChange={(ev) => setW(Number(ev.target.value))} aria-label="Slope w" />
          <span className={styles.value}>{f2(line.w)}</span>
        </label>
        <label className={styles.slider}>
          <span className={`${shared.groupLabel} ${styles.label}`}>intercept b</span>
          <input className={shared.slider} type="range" min={-4} max={8} step={0.01} value={r2(line.b)} onChange={(ev) => setB(Number(ev.target.value))} aria-label="Intercept b" />
          <span className={styles.value}>{f2(line.b)}</span>
        </label>
      </div>
      <svg role="img" viewBox={`0 0 ${W} ${H}`} className={styles.plot} aria-label={`Eight points and the line ${lineText(line.w, line.b)}. ${status}`}>
        <defs>
          <clipPath id="regression-clip">
            <rect x={PAD.left} y={PAD.top} width={X_MAX * UNIT} height={Y_MAX * UNIT * 0.75} />
          </clipPath>
        </defs>
        {Array.from({ length: X_MAX + 1 }, (_, i) => (
          <g key={`x${i}`}>
            <line x1={sx(i)} x2={sx(i)} y1={sy(0)} y2={sy(Y_MAX)} stroke={RULE} />
            <text x={sx(i)} y={sy(0) + 16} textAnchor="middle" fontFamily={MONO} fontSize={10} fill={FADE}>
              {i}
            </text>
          </g>
        ))}
        {Array.from({ length: Y_MAX / 2 + 1 }, (_, i) => (
          <g key={`y${i}`}>
            <line x1={sx(0)} x2={sx(X_MAX)} y1={sy(i * 2)} y2={sy(i * 2)} stroke={RULE} />
            <text x={sx(0) - 6} y={sy(i * 2) + 3} textAnchor="end" fontFamily={MONO} fontSize={10} fill={FADE}>
              {i * 2}
            </text>
          </g>
        ))}
        <g clipPath="url(#regression-clip)">
          {res.map((p) => (
            <line key={`r${p.x}`} data-testid="residual" x1={sx(p.x)} x2={sx(p.x)} y1={r2(sy(p.y))} y2={r2(sy(clampY(p.fit)))} stroke={ACCENT} strokeWidth={1.5} strokeDasharray="3 3" />
          ))}
          <line data-testid="fit-line" x1={sx(0)} x2={sx(X_MAX)} y1={r2(sy(clampY(line.b)))} y2={r2(sy(clampY(line.w * X_MAX + line.b)))} stroke={ACCENT} strokeWidth={2.5} />
        </g>
        {points.map(([x, y]) => (
          <circle key={`p${x}`} cx={sx(x)} cy={sy(y)} r={5} fill={BLUE} stroke="#ffffff" strokeWidth={1.5} />
        ))}
        <text x={sx(0) + 6} y={sy(Y_MAX) + 14} textAnchor="start" fontFamily={MONO} fontSize={11} fill={INK}>
          {lineText(line.w, line.b)}
        </text>
      </svg>
      <p className={shared.caption}>
        Blue dots are the points and the red line is the model. Each dashed line is a residual: how far a point sits above or below the
        line. The mean squared error squares every residual and averages them. Gradient descent uses a step size of 0.02, starting
        from the flat line y = 0.
      </p>
    </Figure>
  )
}
