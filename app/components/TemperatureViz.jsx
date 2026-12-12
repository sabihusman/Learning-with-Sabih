'use client'

import { useRef, useState } from 'react'
import Figure from './Figure'
import { CANDIDATES, T_MIN, T_MAX, P_MIN, P_MAX, samplingDist, entropy, makeRng, drawCounts, totalOf, largestGap } from './temperatureData'
import { INK, FADE, ACCENT, BLUE, LINE, CONTROL_BG, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './TemperatureViz.module.css'

// ── SVG geometry ──────────────────────────────────────────────────────────────
const VB_W = 560
const TOP = 14
const ROW_H = 40
const LABEL_W = 132
const PCT_W = 118
const BAR_X = LABEL_W + 8
const BAR_MAX = VB_W - BAR_X - PCT_W - 8
const VB_H = TOP + CANDIDATES.length * ROW_H + 6
const SVG_MIN_WIDTH = 430
const SEED = 1

const LOGIT = Object.fromEntries(CANDIDATES.map((c) => [c.word, c.logit]))
const pct = (x) => `${(x * 100).toFixed(1)}%`
// Server and browser can differ in the last digit of Math.exp, so every number that
// reaches an SVG attribute goes through r2 (vizRound.js): identical markup on both
// sides, no hydration mismatch.

export default function TemperatureViz() {
  const [t, setT] = useState(1.0)
  const [topP, setTopP] = useState(1.0)
  const [counts, setCounts] = useState({})
  const [last, setLast] = useState(null)
  const rngRef = useRef(makeRng(SEED))

  const dist = samplingDist(t, topP)
  const top = dist.reduce((a, b) => (a.q >= b.q ? a : b), { word: '—', q: 0 })
  const keptCount = dist.filter((x) => x.kept).length
  const cutMass = dist.filter((x) => !x.kept).reduce((s, x) => s + x.p, 0)
  const ent = entropy(dist.filter((x) => x.kept).map((x) => ({ p: x.q })))
  const n = totalOf(counts)
  const gap = largestGap(dist, counts)

  // counts only mean something for one distribution, so changing either slider clears them
  const clearSamples = () => {
    rngRef.current = makeRng(SEED)
    setCounts({})
    setLast(null)
  }
  const sample = (howMany) => {
    const r = drawCounts(dist, howMany, rngRef.current, counts)
    setCounts(r.counts)
    setLast(r.last)
  }

  let status
  if (n > 0) status = `${n} ${n === 1 ? 'sample' : 'samples'} drawn, last: ${last}. The largest gap between a word's observed share and its probability is ${(gap * 100).toFixed(1)} points.`
  else if (keptCount < dist.length) status = `Top-p ${topP.toFixed(2)} keeps ${keptCount} of ${dist.length} words and cuts ${pct(cutMass)} of the probability; the kept words are rescaled to sum to 100%.`
  else if (t <= 0.3) status = 'Low temperature: dividing the scores by a small number spreads them apart, so the top word takes almost everything.'
  else if (t >= 1.4) status = 'High temperature: dividing the scores by a large number pulls them together, so the probabilities flatten.'
  else status = 'Each score is divided by the temperature, then the results are turned into probabilities.'

  const readouts = [
    { label: 'temperature', value: t.toFixed(2) },
    { label: 'top-p', value: topP.toFixed(2) },
    { label: 'words kept', value: `${keptCount} of ${dist.length}` },
    { label: 'top word', value: `${top.word} (${pct(top.q)})` },
    { label: 'entropy', value: `${ent.toFixed(2)} bits` },
    { label: 'samples', value: n },
    { label: 'largest gap', value: gap === null ? '-' : `${(gap * 100).toFixed(1)} pts` },
  ]

  const controls = [
    { label: 'Sample a word', onClick: () => sample(1), variant: 'primary' },
    { label: 'Sample 100', onClick: () => sample(100) },
    { label: 'Sample 1000', onClick: () => sample(1000) },
    { label: 'Reset', onClick: clearSamples, disabled: n === 0 },
  ]

  return (
    <Figure
      eyebrow="Language models"
      title="Temperature and top-p reshape the next-word distribution"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Slide the temperature to 2.0 and note the chance of moon. Then lower top-p to 0.90 and watch which words are cut. Reset both, press Sample a word ten times, then Sample 100 and Sample 1000, and watch the largest gap between observed and expected shares."
    >
      <p className={styles.context}>
        The cat sat on the <span className={styles.blank}>___</span>
      </p>

      <div className={shared.scroll}>
        <svg
          role="img"
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className={styles.svg}
          style={{ minWidth: SVG_MIN_WIDTH }}
          aria-label="For each candidate word: its score divided by the temperature, its sampling probability as a bar, and the share of samples it has received. Words cut by top-p are greyed."
        >
          {dist.map((x, i) => {
            const y = TOP + i * ROW_H
            const isTop = x.word === top.word
            const shown = x.kept ? x.q : x.p
            const w = r2(Math.max(shown * BAR_MAX, 1))
            const seen = counts[x.word] || 0
            const share = n > 0 ? seen / n : null
            return (
              <g key={x.word} data-word={x.word} data-kept={x.kept ? 'yes' : 'no'}>
                <text x={LABEL_W} y={y + 16} fontSize={13} fill={x.kept ? INK : FADE} fontFamily={MONO} fontWeight={isTop ? 700 : 400} textAnchor="end">
                  {x.word}
                </text>
                <text x={LABEL_W} y={y + 29} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="end">
                  {`${LOGIT[x.word].toFixed(1)} ÷ ${t.toFixed(2)} = ${(LOGIT[x.word] / t).toFixed(2)}`}
                </text>
                <rect x={BAR_X} y={y + 8} width={BAR_MAX} height={ROW_H - 18} rx={3} fill={CONTROL_BG} />
                <rect
                  x={BAR_X}
                  y={y + 8}
                  width={w}
                  height={ROW_H - 18}
                  rx={3}
                  fill={!x.kept ? LINE : isTop ? ACCENT : BLUE}
                  opacity={x.kept ? r2(0.45 + x.q * 0.5) : 0.9}
                  className={styles.probBar}
                />
                {share !== null && x.kept && (
                  <line data-observed={x.word} x1={r2(BAR_X + share * BAR_MAX)} y1={y + 4} x2={r2(BAR_X + share * BAR_MAX)} y2={y + ROW_H - 6} stroke={INK} strokeWidth={2} />
                )}
                <text x={BAR_X + BAR_MAX + 6} y={y + 16} fontSize={12} fill={x.kept ? INK : FADE} fontFamily={MONO} fontWeight={isTop ? 700 : 400}>
                  {x.kept ? pct(x.q) : `cut (was ${pct(x.p)})`}
                </text>
                {share !== null && (
                  <text x={BAR_X + BAR_MAX + 6} y={y + 29} fontSize={9} fill={FADE} fontFamily={MONO}>
                    {`seen ${seen} (${pct(share)})`}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      <div className={styles.sliderRow}>
        <span className={styles.sliderLabel}>temperature</span>
        <input
          className={`${shared.slider} ${styles.slider}`}
          type="range"
          min={T_MIN}
          max={T_MAX}
          step={0.05}
          value={t}
          onChange={(e) => {
            setT(Number(e.target.value))
            clearSamples()
          }}
          aria-label="Temperature"
        />
        <span className={styles.tValue}>{t.toFixed(2)}</span>
      </div>
      <div className={styles.sliderRow}>
        <span className={styles.sliderLabel}>top-p</span>
        <input
          className={`${shared.slider} ${styles.slider}`}
          type="range"
          min={P_MIN}
          max={P_MAX}
          step={0.05}
          value={topP}
          onChange={(e) => {
            setTopP(Number(e.target.value))
            clearSamples()
          }}
          aria-label="Top-p"
        />
        <span className={styles.tValue}>{topP.toFixed(2)}</span>
      </div>
      <div className={styles.endsRow}>
        <span className={styles.left}>bar: the chance each word is sampled</span>
        <span className={styles.right}>black tick: its share of the samples so far</span>
      </div>

      <p className={shared.caption}>
        The five candidate words and their scores are hand-set; a real model scores every token in its vocabulary.
        The arithmetic is the real one: each score is divided by the temperature, softmax turns the results into
        probabilities, and top-p keeps the most likely words until their probabilities reach p, then rescales them.
        Samples come from a seeded random generator, so the same clicks give the same draws, and moving a slider
        clears them.
      </p>
    </Figure>
  )
}
