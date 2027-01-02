'use client'

import { useState } from 'react'
import Figure from './Figure'
import { ACTIVATIONS, B, LAYERS, STEPS, W, X, Y, backward, costForShape, withBias } from './backpropData'
import { FADE, ACCENT, BLUE, AMBER, AMBER_TEXT, RULE, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './BackpropViz.module.css'

// a tiny negative number rounds to "-0.000"; show plain zero instead
const f3 = (x) => x.toFixed(3).replace(/^-(0\.000)$/, '$1')
const VB_W = 560
const VB_H = 260
const COL_X = [60, 210, 360, 500]
const R = 22
const nodeY = (l, j) => {
  const n = LAYERS[l]
  const gap = 78
  return r2(VB_H / 2 - ((n - 1) * gap) / 2 + j * gap)
}
const NAMES = [['x1', 'x2'], ['h1', 'h2', 'h3'], ['h4', 'h5'], ['out']]
const SMALL = costForShape(LAYERS)
const BIG_SHAPE = [100, 100, 100, 100, 1]
const BIG = costForShape(BIG_SHAPE)

// The step's sum, written out with its numbers.
function explain(step, run, act) {
  const { layer: l, node: j, pass } = step
  const name = NAMES[l][j]
  if (pass === 'forward') {
    const terms = W[l - 1][j].map((w, i) => `${f3(w)} × ${f3(run.a[l - 1][i])}`).join(' + ')
    const fn = l === LAYERS.length - 1 ? 'sigmoid' : ACTIVATIONS[act].label
    return `${name}: z = ${terms} + ${f3(run.biases[l - 1][j])} = ${f3(run.z[l][j])}; output ${fn}(z) = ${f3(run.a[l][j])}`
  }
  if (l === LAYERS.length - 1) return `out: error = prediction - answer = ${f3(run.p)} - ${Y} = ${f3(run.delta[l][j])}`
  const terms = W[l].map((row, k) => `${f3(row[j])} × ${f3(run.delta[l + 1][k])}`).join(' + ')
  const slope = ACTIVATIONS[act].slope(run.z[l][j])
  return `${name}: error = (${terms}) × slope ${f3(slope)} = ${f3(run.delta[l][j])}`
}

export default function BackpropViz() {
  const [act, setAct] = useState('tanh')
  const [bias, setBias] = useState(B[0][0])
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState({ l: 0, j: 0, i: 0 })

  const biases = withBias(bias)
  const run = { ...backward(act, biases), biases }
  const done = STEPS.slice(0, step)
  const seenForward = (l, j) => l === 0 || done.some((s) => s.pass === 'forward' && s.layer === l && s.node === j)
  const seenBackward = (l, j) => done.some((s) => s.pass === 'backward' && s.layer === l && s.node === j)
  const current = step > 0 ? STEPS[step - 1] : null

  const g = run.gradW[picked.l][picked.j][picked.i]
  const gradKnown = seenBackward(picked.l + 1, picked.j)
  const zeroGrads = run.gradW.flat(2).filter((x) => Math.abs(x) < 5e-4).length

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(STEPS.length, s + 1)), disabled: step === STEPS.length, variant: 'primary' },
    { label: 'Back', onClick: () => setStep((s) => Math.max(0, s - 1)), disabled: step === 0 },
    { label: 'Run both passes', onClick: () => setStep(STEPS.length), disabled: step === STEPS.length },
    { label: 'Reset', onClick: () => setStep(0), disabled: step === 0 },
  ]

  let status = 'Press Step to run the forward pass, one neuron at a time.'
  if (current) status = `${current.pass === 'forward' ? 'Forward' : 'Backward'}. ${explain(current, run, act)}`

  const pickedName = `${NAMES[picked.l][picked.i]} to ${NAMES[picked.l + 1][picked.j]}`
  const readouts = [
    { label: 'step', value: `${step} of ${STEPS.length}` },
    { label: 'loss', value: seenForward(3, 0) ? f3(run.loss) : 'not yet' },
    { label: 'selected weight', value: `${pickedName}, ${f3(W[picked.l][picked.j][picked.i])}` },
    { label: 'its gradient', value: gradKnown ? f3(g) : 'after the backward pass reaches it' },
    { label: 'weights with no gradient', value: step === STEPS.length ? `${zeroGrads} of 14` : 'not yet' },
  ]

  return (
    <Figure
      eyebrow="Training"
      title="One backward pass, every gradient"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through both passes and watch where each error comes from. Click a weight and read its gradient. Then raise the bias of h1 and watch the error at h1, and the gradients of the weights into it. Switch to ReLU and lower the bias instead."
    >
      <div className={shared.group} role="group" aria-label="Hidden activation">
        <span className={shared.groupLabel}>hidden activation</span>
        {Object.entries(ACTIVATIONS).map(([id, a]) => (
          <button key={id} type="button" className={shared.btn} aria-pressed={id === act} onClick={() => setAct(id)}>
            {a.label}
          </button>
        ))}
      </div>
      <div className={shared.group}>
        <label htmlFor="bp-bias" className={shared.groupLabel}>bias of h1</label>
        <input id="bp-bias" className={shared.slider} type="range" min={-6} max={6} step={0.1} value={bias} onChange={(e) => setBias(Number(e.target.value))} />
        <span className={styles.value}>{bias.toFixed(1)}</span>
      </div>

      <div className={shared.scroll}>
        <svg role="group" viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.svg} aria-label="The network: two inputs, hidden layers of three and two neurons, one output. Each connection is a weight; click one to select it.">
          {W.map((layer, l) =>
            layer.map((row, j) =>
              row.map((w, i) => {
                const on = picked.l === l && picked.j === j && picked.i === i
                const x1 = COL_X[l] + R
                const y1 = nodeY(l, i)
                const x2 = COL_X[l + 1] - R
                const y2 = nodeY(l + 1, j)
                return (
                  <g
                    key={`${l}-${j}-${i}`}
                    className={styles.edge}
                    data-weight={`${l}-${j}-${i}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={on}
                    aria-label={`weight ${NAMES[l][i]} to ${NAMES[l + 1][j]}, ${f3(w)}`}
                    onClick={() => setPicked({ l, j, i })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setPicked({ l, j, i })
                      }
                    }}
                  >
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={12} />
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? ACCENT : FADE} strokeWidth={on ? 3 : r2(0.8 + Math.abs(w) * 1.4)} opacity={on ? 1 : 0.55} />
                  </g>
                )
              }),
            ),
          )}
          {LAYERS.map((n, l) =>
            Array.from({ length: n }, (_, j) => {
              const isCurrent = current?.layer === l && current?.node === j
              const fwd = seenForward(l, j)
              const bwd = l > 0 && seenBackward(l, j)
              const cx = COL_X[l]
              const cy = nodeY(l, j)
              let stroke = RULE
              if (isCurrent) stroke = current.pass === 'forward' ? BLUE : AMBER
              return (
                <g key={`${l}-${j}`} data-node={NAMES[l][j]}>
                  <circle cx={cx} cy={cy} r={R} fill="#ffffff" stroke={stroke} strokeWidth={isCurrent ? 3 : 1.4} />
                  <text x={cx} y={cy - 5} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="middle">{NAMES[l][j]}</text>
                  <text x={cx} y={cy + 9} fontSize={11} fill={BLUE} fontFamily={MONO} textAnchor="middle" fontWeight={700}>
                    {fwd ? f3(run.a[l][j]) : ''}
                  </text>
                  {bwd && (
                    <text x={cx} y={cy + R + 13} fontSize={11} fill={AMBER_TEXT} fontFamily={MONO} textAnchor="middle" fontWeight={700} data-delta={NAMES[l][j]}>
                      {f3(run.delta[l][j])}
                    </text>
                  )}
                </g>
              )
            }),
          )}
          <text x={COL_X[0]} y={VB_H - 6} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="middle">inputs</text>
          <text x={COL_X[3]} y={VB_H - 6} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="middle">answer {Y}</text>
        </svg>
      </div>
      <div className={shared.legend}>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: BLUE, borderColor: BLUE }} /><span>value, from the forward pass</span></span>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: AMBER, borderColor: AMBER }} /><span>error, from the backward pass</span></span>
      </div>

      <p className={styles.gradient} data-testid="gradient-line">
        {gradKnown
          ? `gradient of ${pickedName} = value of ${NAMES[picked.l][picked.i]} × error at ${NAMES[picked.l + 1][picked.j]} = ${f3(run.a[picked.l][picked.i])} × ${f3(run.delta[picked.l + 1][picked.j])} = ${f3(g)}`
          : `gradient of ${pickedName} = value of ${NAMES[picked.l][picked.i]} × error at ${NAMES[picked.l + 1][picked.j]}, once the backward pass has reached ${NAMES[picked.l + 1][picked.j]}`}
      </p>

      <p className={shared.caption}>
        Inputs {X.join(' and ')}, answer {Y}; the output uses a sigmoid and cross-entropy loss, so its error is the
        prediction minus the answer. Every value and error is computed from the hand-set weights shown. For this network
        the backward pass finds all 14 weight gradients with {SMALL.backprop} multiplications; following every path from
        each weight separately, with nothing shared, takes {SMALL.paths}. For 100 inputs, {BIG_SHAPE.length - 2} hidden
        layers of 100 and one output the counts are {BIG.backprop.toLocaleString('en-US')} and{' '}
        {BIG.paths.toLocaleString('en-US')}. Bias gradients are the errors themselves and are not counted.
      </p>
    </Figure>
  )
}
