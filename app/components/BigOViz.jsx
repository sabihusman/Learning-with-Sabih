'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import Figure from './Figure'
import { useAnimationSpeedRef } from './animationSpeed'
import { usePacedInterval } from './usePacedInterval'
import { CATEGORICAL, MONO, textColor } from './vizPalette'
import { r2 } from './vizRound'
import { LANES as DATA_LANES, N_MAX, DEFAULT_N, doublingFactors, canDouble } from './bigOData'
import styles from './BigOViz.module.css'
import shared from './vizShared.module.css'

// Lane colours are the shared identity palette, in lane order.
const LANES = DATA_LANES.map((l, i) => ({ ...l, color: CATEGORICAL[i] }))
const TICK_MS = 40

const OPS_PER_SECOND = 2e9
// N_MAX (in bigOData) is 140: the naive-Fibonacci lane crosses the age of the universe
// at n = 129, so the "> age of universe" label is reachable with headroom.
const BASE_DURATION_MS = 2500 // the O(n) reference lane finishes in this time

// Age of the universe in seconds, built from the same 3.15e7 seconds-per-year figure fmtTime
// uses so the cutoff stays internally consistent. 13.8e9 years is an approximate figure.
const AGE_OF_UNIVERSE_S = 13.8e9 * 3.15e7

const fmtOps = (v) => {
  if (v < 1000) return Math.round(v).toString()
  if (v < 1e6) return (v / 1e3).toFixed(1) + 'K'
  if (v < 1e9) return (v / 1e6).toFixed(1) + 'M'
  if (v < 1e12) return (v / 1e9).toFixed(1) + 'B'
  return v.toExponential(1)
}
const fmtFactor = (x) => (x < 100 ? `×${x.toFixed(2)}` : `×${fmtOps(x)}`)
const fmtTime = (s) => {
  if (s < 1e-6) return '< 1 µs'
  if (s < 1e-3) return (s * 1e6).toFixed(0) + ' µs'
  if (s < 1) return (s * 1e3).toFixed(0) + ' ms'
  if (s < 60) return s.toFixed(1) + ' s'
  if (s < 3600) return (s / 60).toFixed(1) + ' min'
  if (s < 86400) return (s / 3600).toFixed(1) + ' hr'
  if (s < 3.15e7) return (s / 86400).toFixed(1) + ' days'
  if (s < 3.15e9) return (s / 3.15e7).toFixed(1) + ' yr'
  if (s < AGE_OF_UNIVERSE_S) return (s / 3.15e7).toExponential(1) + ' yr'
  return '> age of universe'
}

// curve chart geometry (log y so all six fit)
const W = 620
const H = 230
const padL = 40
const padR = 14
const padT = 14
const padB = 26
const plotW = W - padL - padR
const plotH = H - padT - padB
const sx = (xv) => padL + (xv / N_MAX) * plotW
const Y_CEIL = 2 ** N_MAX
const sy = (yv) => {
  const ly = Math.log10(Math.max(1, yv))
  const lc = Math.log10(Math.max(1, Y_CEIL))
  return padT + (1 - ly / lc) * plotH
}

export default function BigOViz() {
  const [n, setN] = useState(DEFAULT_N)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(() => Object.fromEntries(LANES.map((l) => [l.key, 0])))
  // Wall-clock integration: simulated elapsed ms accumulates real dt times the shared
  // speed multiplier, so a speed change mid-race applies from the next tick without
  // jumping the bars.
  const simElapsedRef = useRef(0)
  const lastTickRef = useRef(0)
  const speedRef = useAnimationSpeedRef()

  const totals = useMemo(() => Object.fromEntries(LANES.map((l) => [l.key, l.f(n)])), [n])
  const refTotal = Math.max(1, totals['O(n)'])

  const reset = useCallback(() => {
    setRunning(false)
    simElapsedRef.current = 0
    setProgress(Object.fromEntries(LANES.map((l) => [l.key, 0])))
  }, [])

  // Timer-driven cadence (the shared paced interval, never requestAnimationFrame), so
  // the race keeps advancing in a backgrounded tab. Each lane fills at ops/ms set by
  // the O(n) lane finishing in BASE_DURATION_MS; the slow lanes simply never catch up.
  const start = useCallback(() => {
    reset()
    lastTickRef.current = Date.now()
    setRunning(true)
  }, [reset])

  usePacedInterval(running, TICK_MS, () => {
    const now = Date.now()
    simElapsedRef.current += (now - lastTickRef.current) * speedRef.current
    lastTickRef.current = now
    const elapsed = simElapsedRef.current
    const opsPerMs = refTotal / BASE_DURATION_MS
    // Compute the next progress and the all-done condition outside the state updater:
    // each lane's fill depends only on totals and elapsed, not on previous progress, so
    // the updater can stay pure. Stopping the race runs after setProgress, not inside it.
    const next = {}
    let allDone = true
    for (const l of LANES) {
      const done = Math.min(totals[l.key], opsPerMs * elapsed)
      next[l.key] = done
      if (done < totals[l.key]) allDone = false
    }
    setProgress(next)
    if (allDone) setRunning(false)
  })

  const onSlide = (e) => {
    setN(parseInt(e.target.value, 10))
    reset()
  }
  const onDouble = () => {
    if (!canDouble(n)) return
    setN(2 * n)
    reset()
  }
  const factors = useMemo(() => doublingFactors(n), [n])

  const controls = [{ label: running ? 'Reset' : 'Start race', onClick: running ? reset : start, variant: 'primary' }]
  const status = running
    ? 'Racing: the fast lanes finish, the slow ones keep crawling'
    : 'Press Start to race the six classes, then slide n'
  const readouts = [
    { label: 'input size', value: `n = ${n}` },
    { label: 'Θ(φⁿ) at n', value: fmtTime(totals['O(2^n)'] / OPS_PER_SECOND) },
  ]

  // curve paths, recomputed only when geometry constants change (not per n)
  const paths = useMemo(
    () =>
      LANES.map((c) => {
        let d = ''
        let started = false
        let leftChart = false
        for (let i = 0; i <= 200; i += 1) {
          const xv = (i / 200) * N_MAX
          const py = sy(c.f(xv))
          if (py < padT) {
            leftChart = true
            if (started) d += ` L ${sx(xv).toFixed(1)} ${padT}`
            break
          }
          d += `${started ? 'L' : 'M'} ${sx(xv).toFixed(1)} ${py.toFixed(1)} `
          started = true
        }
        return { ...c, d, leftChart }
      }),
    []
  )

  return (
    <Figure
      eyebrow="Complexity"
      title="Big-O and time complexity"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Press Start to race the six classes at n = 20. Then press Double n and read the doubling panel: which classes barely notice, which double, and which blow up? Double again, and compare the time and memory columns for merge sort and naive Fibonacci."
    >
      {/* PART 1: the race */}
      <div className={styles.raceCard}>
        {LANES.map((l) => {
          const done = progress[l.key]
          const total = totals[l.key]
          const pct = Math.max(0, Math.min(1, done / total))
          const finished = done >= total
          return (
            <div key={l.key} className={styles.lane}>
              <div className={styles.laneHead}>
                <span className={styles.laneLabel} style={{ color: textColor(l.color) }}>
                  {l.label}
                  <span className={styles.laneAlgo}>{l.algo}</span>
                </span>
                <span className={styles.laneStat} style={{ color: finished ? textColor(l.color) : 'var(--fade)' }}>
                  {finished ? 'done' : `${fmtOps(done)} / ${fmtOps(total)}`}
                </span>
              </div>
              <div className={styles.bar}>
                <div className={styles.barFill} style={{ width: `${r2(pct * 100)}%`, background: l.color }} />
              </div>
            </div>
          )
        })}
      </div>

      {/* shared input-size slider: drives all three parts */}
      <div className={`${shared.group} ${styles.sliderRow}`}>
        <span className={shared.groupLabel}>input size n</span>
        <input className={shared.slider} type="range" min="1" max={N_MAX} step="1" value={n} onChange={onSlide} aria-label="Input size n" />
        <span className={styles.sliderValue}>{n}</span>
        <button type="button" className={shared.btn} onClick={onDouble} disabled={!canDouble(n)}>
          Double n
        </button>
      </div>

      {/* PART 2: wall-clock estimate at the current n */}
      <div className={styles.wallClock}>
        <div className={styles.wallClockLabel}>time at n = {n} (at 2 billion ops/sec)</div>
        <div className={styles.wallGrid}>
          {LANES.map((l) => (
            <div key={l.key} className={styles.wallRow}>
              <span className={styles.wallRowLabel} style={{ color: textColor(l.color) }}>{l.label}</span>
              <span>{fmtTime(totals[l.key] / OPS_PER_SECOND)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* the doubling test: work at 2n over work at n */}
      <div className={styles.wallClock} data-panel="doubling">
        <div className={styles.wallClockLabel}>if n doubles from {n} to {2 * n}, the work multiplies by</div>
        <div className={styles.wallGrid}>
          {LANES.map((l) => (
            <div key={l.key} className={styles.wallRow} data-lane={l.key}>
              <span className={styles.wallRowLabel} style={{ color: textColor(l.color) }}>{l.label}</span>
              <span>{fmtFactor(factors[l.key])}</span>
            </div>
          ))}
        </div>
      </div>

      {/* PART 3: the exact log-scale curve */}
      <div className={styles.curveLabel}>the exact picture</div>
      <p className={styles.curveIntro}>
        The race shows the feel; here is the precise shape. Same six classes, operation count against input size, on a
        log scale so all six fit.
      </p>
      <div className={styles.curveCard}>
        <div className={shared.scroll}>
          <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label="Operation count versus input size n for six complexity classes, on a log scale. A dashed marker tracks the current n.">
            <text x={12} y={padT + plotH / 2} fontFamily={MONO} fontSize="10" fill="var(--fade)" textAnchor="middle" transform={`rotate(-90 12 ${padT + plotH / 2})`}>
              ops (log)
            </text>
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--rule)" />
            <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="var(--rule)" />
            <line x1={sx(n)} y1={padT} x2={sx(n)} y2={padT + plotH} stroke="var(--accent)" strokeDasharray="3 4" opacity="0.5" />
            <text x={sx(n)} y={padT + plotH + 18} fontFamily={MONO} fontSize="10" fill="var(--accent)" textAnchor="middle">
              n={n}
            </text>
            {[0, 30, 60, 90, 120].map((t) => (
              <text key={t} x={sx(t)} y={padT + plotH + 18} fontFamily={MONO} fontSize="10" fill="var(--fade)" textAnchor="middle">
                {t}
              </text>
            ))}
            {paths.map((c) => (
              <g key={c.key}>
                <path d={c.d} fill="none" stroke={c.color} strokeWidth="1.8" />
                {c.leftChart && (
                  <text x={W - padR - 4} y={padT + 10} fontFamily={MONO} fontSize="10" fill={c.color} textAnchor="end">
                    {c.label} &#8593; off-chart
                  </text>
                )}
              </g>
            ))}
            {LANES.map((c) => {
              const py = sy(c.f(n))
              if (py < padT) return null
              return <circle key={c.key} cx={sx(n)} cy={r2(py)} r="3" fill={c.color} stroke="#ffffff" strokeWidth="1.3" />
            })}
          </svg>
        </div>
      </div>

      {/* PART 4: space, the other resource */}
      <div className={styles.curveLabel}>space: the other cost</div>
      <div className={styles.wallClock} data-panel="space">
        <div className={styles.wallClockLabel}>extra memory at n = {n}, beyond the input itself</div>
        <div className={styles.spaceGrid}>
          {LANES.map((l) => (
            <div key={l.key} className={styles.spaceRow} data-lane={l.key}>
              <span className={styles.wallRowLabel} style={{ color: textColor(l.color) }}>{l.algo.split(',')[0]}</span>
              <span>{l.spaceLabel}</span>
              <span>{fmtOps(l.space(n))} {l.space(n) === 1 ? 'unit' : 'units'}</span>
              <span className={styles.spaceNote}>{l.spaceNote}</span>
            </div>
          ))}
        </div>
      </div>

      <p className={shared.caption}>
        Each lane plots its class&apos;s growth function (1, log2 n, n, n log2 n, n²), not a count from one
        implementation, which would differ by a constant factor. The last lane is the real number of calls naive
        Fibonacci makes. Times assume two billion operations a second, and the race speed is set for watching, not
        taken from any processor. Memory is for the usual textbook version of each algorithm, counted in items or stack
        frames.
      </p>
    </Figure>
  )
}
