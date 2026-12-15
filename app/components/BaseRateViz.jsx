'use client'

import { useState } from 'react'
import Figure from './Figure'
import { GRID, GROUPS, POPULATION, PRESETS, counts, exact, runs } from './probabilityData'
import { ACCENT, ACCENT_SOFT, AMBER, RULE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './BaseRateViz.module.css'

const PREVALENCES = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5]
const FILL = { tp: ACCENT, fn: ACCENT_SOFT, fp: AMBER, tn: '#ebe8e0' }
const pct = (x, d = 1) => `${(100 * x).toFixed(d)}%`
const num = (x) => x.toLocaleString('en-US')
const CELL = 4
const SIZE = GRID * CELL
// white lines every 10 people, so the grid reads as 100 blocks of 100
const BLOCK_LINES = Array.from({ length: 9 }, (_, i) => (i + 1) * 10 * CELL)

export default function BaseRateViz() {
  const [prevIndex, setPrevIndex] = useState(3)
  const [sensitivity, setSensitivity] = useState(0.99)
  const [specificity, setSpecificity] = useState(0.99)
  const prevalence = PREVALENCES[prevIndex]

  const c = counts(prevalence, sensitivity, specificity)
  const e = exact(prevalence, sensitivity, specificity)
  const positives = c.tp + c.fp

  const applyPreset = (p) => {
    setPrevIndex(PREVALENCES.indexOf(p.prevalence))
    setSensitivity(p.sensitivity)
    setSpecificity(p.specificity)
  }
  const isPreset = (p) => p.prevalence === prevalence && p.sensitivity === sensitivity && p.specificity === specificity

  const status = `Of ${num(POPULATION)} people, ${num(c.sick)} have the condition and ${num(positives)} test positive. Only ${num(c.tp)} of those positives have it: a positive result is right ${pct(e.ppv)} of the time, though the test is right about ${pct(e.accuracy)} of people overall.`

  const readouts = [
    { label: 'people with the condition', value: `${num(c.sick)} of ${num(POPULATION)}` },
    { label: 'positive results', value: num(positives) },
    { label: 'positives who have it', value: num(c.tp) },
    { label: 'chance a positive is right', value: pct(e.ppv) },
    { label: 'chance a negative is right', value: pct(e.npv, 2) },
    { label: 'test right overall', value: pct(e.accuracy) },
  ]

  return (
    <Figure
      eyebrow="Probability"
      title="Ten thousand people, one test"
      status={status}
      readouts={readouts}
      tryThis="Start with the rare condition and the 99% test, and find the positives in the grid. How many of them have the condition? Then make the condition more common, then rarer, keeping the test the same. Last, keep it rare and make the test weaker."
    >
      <div className={shared.group} role="group" aria-label="Try a case">
        <span className={shared.groupLabel}>try</span>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className={shared.btn} aria-pressed={isPreset(p)} onClick={() => applyPreset(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className={styles.sliders}>
        <label className={styles.slider}>
          <span className={`${shared.groupLabel} ${styles.label}`}>how common</span>
          <input className={shared.slider} type="range" min={0} max={PREVALENCES.length - 1} step={1} value={prevIndex} onChange={(ev) => setPrevIndex(Number(ev.target.value))} aria-label="How common the condition is" />
          <span className={styles.value}>{pct(prevalence)}</span>
        </label>
        <label className={styles.slider}>
          <span className={`${shared.groupLabel} ${styles.label}`}>sensitivity</span>
          <input className={shared.slider} type="range" min={0.5} max={1} step={0.01} value={sensitivity} onChange={(ev) => setSensitivity(Number(ev.target.value))} aria-label="Sensitivity" />
          <span className={styles.value}>{pct(sensitivity, 0)}</span>
        </label>
        <label className={styles.slider}>
          <span className={`${shared.groupLabel} ${styles.label}`}>specificity</span>
          <input className={shared.slider} type="range" min={0.5} max={1} step={0.01} value={specificity} onChange={(ev) => setSpecificity(Number(ev.target.value))} aria-label="Specificity" />
          <span className={styles.value}>{pct(specificity, 0)}</span>
        </label>
      </div>

      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${SIZE} ${SIZE}`} className={styles.grid} aria-label={`A grid of ${num(POPULATION)} squares, one per person. ${status}`}>
          <rect x={0} y={0} width={SIZE} height={SIZE} fill="#ffffff" stroke={RULE} />
          {runs(c).map((r) => (
            <rect key={`${r.group}-${r.row}-${r.col}`} data-group={r.group} x={r.col * CELL} y={r.row * CELL} width={r.width * CELL} height={CELL} fill={FILL[r.group]} />
          ))}
          {BLOCK_LINES.map((v) => (
            <g key={v} stroke="#ffffff" strokeWidth={1}>
              <line x1={v} y1={0} x2={v} y2={SIZE} />
              <line x1={0} y1={v} x2={SIZE} y2={v} />
            </g>
          ))}
        </svg>
      </div>
      <div className={shared.legend}>
        {GROUPS.map((g) => (
          <span key={g.id} className={shared.legendItem}>
            <span className={shared.swatch} style={{ background: FILL[g.id], borderColor: FILL[g.id] }} />
            <span>
              {g.label}: <strong data-count={g.id}>{num(c[g.id])}</strong>
            </span>
          </span>
        ))}
      </div>

      <p className={styles.bayes} data-testid="bayes-line">
        P(has it | positive) = {sensitivity.toFixed(2)} × {prevalence} / ({sensitivity.toFixed(2)} × {prevalence} +{' '}
        {(1 - specificity).toFixed(2)} × {(1 - prevalence).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}) = {pct(e.ppv)}
      </p>

      <p className={shared.caption}>
        Each small square is one person, and the white lines mark off blocks of 100. Counts are expected values rounded to whole people, so they can differ slightly from
        the exact percentages, which come from Bayes&apos; rule. Sensitivity is the share of people with the condition who
        test positive; specificity is the share of people without it who test negative.
      </p>
    </Figure>
  )
}
