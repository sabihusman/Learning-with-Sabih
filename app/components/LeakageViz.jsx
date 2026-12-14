'use client'

import { useState } from 'react'
import Figure from './Figure'
import { EXPERIMENT, FLOOR, PROTOCOLS, SETTINGS, SIZES, predict, truth } from './leakageData'
import { INK, FADE, ACCENT, BLUE, AMBER, RULE, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './LeakageViz.module.css'

const N = SETTINGS.length
const f3 = (x) => x.toFixed(3)
const lambdaText = (l) => (l === 0 ? '0' : String(l))

// ── history chart: error of the kept model after each setting tried ───────────────
const W = 520
const H = 210
const L = 44
const R = 12
const T = 12
const B = 30
const Y_MAX = 0.2
const hx = (i) => r2(L + ((i - 1) / (N - 1)) * (W - L - R))
const hy = (v) => r2(T + (1 - Math.min(v, Y_MAX) / Y_MAX) * (H - T - B))
const path = (steps, key) => steps.map((s, i) => `${i === 0 ? 'M' : 'L'}${hx(s.tried)},${hy(s[key])}`).join(' ')

// ── fit plot: the kept model's curve over x in [0, 1] ─────────────────────────────
const FW = 520
const FH = 170
const FY_MIN = -1.4
const FY_MAX = 1.9
const fx = (x) => r2(16 + x * (FW - 32))
const fy = (y) => r2(10 + (1 - (Math.max(FY_MIN, Math.min(FY_MAX, y)) - FY_MIN) / (FY_MAX - FY_MIN)) * (FH - 20))
const curve = (g) =>
  Array.from({ length: 121 }, (_, i) => i / 120)
    .map((x, i) => `${i === 0 ? 'M' : 'L'}${fx(x)},${fy(g(x))}`)
    .join(' ')

export default function LeakageViz() {
  const [protocolId, setProtocolId] = useState('leaky')
  const [tried, setTried] = useState(1)
  const [reveal, setReveal] = useState(false)

  const protocol = PROTOCOLS.find((p) => p.id === protocolId)
  const steps = EXPERIMENT.history(protocolId, tried)
  const now = steps[steps.length - 1]
  const kept = now.best
  const chooseKey = protocol.picksBy

  const pickProtocol = (id) => {
    setProtocolId(id)
    setTried(1)
  }

  const controls = [
    { label: 'Try the next setting', onClick: () => setTried((t) => Math.min(N, t + 1)), disabled: tried === N, variant: 'primary' },
    { label: 'Try 10 more', onClick: () => setTried((t) => Math.min(N, t + 10)), disabled: tried === N },
    { label: 'Start over', onClick: () => setTried(1), disabled: tried === 1 },
  ]

  const status = reveal
    ? `After ${tried} settings the kept model reports a test error of ${f3(now.reported)}. On new data its error is ${f3(now.real)}.`
    : `After ${tried} settings the kept model reports a test error of ${f3(now.reported)}.`

  const readouts = [
    { label: 'settings tried', value: `${tried} of ${N}` },
    { label: 'kept setting', value: `degree ${kept.degree}, penalty ${lambdaText(kept.lambda)}` },
    { label: `chosen by ${chooseKey} error`, value: f3(now.chosenBy) },
    { label: 'reported test error', value: f3(now.reported) },
    { label: 'error on new data', value: reveal ? f3(now.real) : 'hidden' },
  ]

  return (
    <Figure
      eyebrow="Generalization"
      title="Choosing on the test set"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Choose by the test set and press Try 10 more until every setting has been tried, watching the reported test error. Then turn on the error on new data. Start over with Choose by validation, test once, and run the same search."
    >
      <div className={shared.group} role="group" aria-label="How the model is chosen">
        {PROTOCOLS.map((p) => (
          <button key={p.id} type="button" className={shared.btn} aria-pressed={p.id === protocolId} onClick={() => pickProtocol(p.id)}>
            {p.label}
          </button>
        ))}
        <button type="button" className={shared.btn} aria-pressed={reveal} onClick={() => setReveal((r) => !r)}>
          Show error on new data
        </button>
      </div>

      <p className={styles.label}>error of the kept model, after each setting tried</p>
      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 560, minWidth: 360, height: 'auto', display: 'block', margin: '0 auto' }} aria-label={`A line chart over ${N} settings. ${status}`}>
          {[0, 0.05, 0.1, 0.15, 0.2].map((v) => (
            <g key={v}>
              <line x1={L} y1={hy(v)} x2={W - R} y2={hy(v)} stroke={RULE} />
              <text x={L - 6} y={hy(v) + 3.5} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="end">{v.toFixed(2)}</text>
            </g>
          ))}
          {[1, 18, 36, 54, 72].map((i) => (
            <text key={i} x={hx(i)} y={H - 12} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="middle">{i}</text>
          ))}
          <line x1={L} y1={hy(FLOOR)} x2={W - R} y2={hy(FLOOR)} stroke={INK} strokeDasharray="2 3" opacity={0.6} />
          <text x={W - R} y={hy(FLOOR) - 4} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="end">noise floor {f3(FLOOR)}</text>
          {chooseKey === 'validation' && <path d={path(steps, 'chosenBy')} fill="none" stroke={AMBER} strokeWidth={1.6} data-line="validation" />}
          <path d={path(steps, 'reported')} fill="none" stroke={BLUE} strokeWidth={2} data-line="reported" />
          {reveal && <path d={path(steps, 'real')} fill="none" stroke={ACCENT} strokeWidth={2} strokeDasharray="5 3" data-line="real" />}
          <circle cx={hx(tried)} cy={hy(now.reported)} r={3.5} fill={BLUE} />
          {reveal && <circle cx={hx(tried)} cy={hy(now.real)} r={3.5} fill={ACCENT} />}
        </svg>
      </div>
      <div className={shared.legend}>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: BLUE, borderColor: BLUE }} /><span>reported test error</span></span>
        {chooseKey === 'validation' && <span className={shared.legendItem}><span className={shared.swatch} style={{ background: AMBER, borderColor: AMBER }} /><span>validation error, used to choose</span></span>}
        {reveal && <span className={shared.legendItem}><span className={shared.swatch} style={{ background: ACCENT, borderColor: ACCENT }} /><span>error on {SIZES.fresh.toLocaleString('en-US')} new points</span></span>}
      </div>

      <p className={styles.label}>the kept model, with the {SIZES.test} test points</p>
      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${FW} ${FH}`} style={{ width: '100%', maxWidth: 560, minWidth: 360, height: 'auto', display: 'block', margin: '0 auto' }} aria-label={`The kept model, degree ${kept.degree}, drawn over x from 0 to 1 with the test points and the true trend.`}>
          <path d={curve(truth)} fill="none" stroke={FADE} strokeWidth={1.2} strokeDasharray="4 3" />
          <path d={curve((x) => predict(kept.w, x))} fill="none" stroke={BLUE} strokeWidth={2} data-testid="kept-curve" />
          {EXPERIMENT.test.map((p) => (
            <circle key={p.x} cx={fx(p.x)} cy={fy(p.y)} r={3.5} fill="#ffffff" stroke={INK} strokeWidth={1.2} />
          ))}
        </svg>
      </div>
      <div className={shared.legend}>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: BLUE, borderColor: BLUE }} /><span>kept model</span></span>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: '#ffffff', borderColor: INK }} /><span>test points</span></span>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: 'transparent', borderColor: FADE, borderStyle: 'dashed' }} /><span>true trend</span></span>
      </div>

      <p className={shared.caption}>
        {N} settings, polynomial degree 1 to 12 with six strengths of a penalty on large coefficients, each fitted to
        15 of {SIZES.train} training points. Validation and test have {SIZES.validation} points each; error is mean
        squared error. Every number is computed. This draw of the data was picked from 240 because it shows the effect
        clearly; the page gives the average over all 240.
      </p>
    </Figure>
  )
}
