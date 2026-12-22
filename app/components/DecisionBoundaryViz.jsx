'use client'

import { useReducer, useRef } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, PAPER, RULE, LINE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './DecisionBoundaryViz.module.css'
import {
  INITIAL_POINTS,
  ZERO_WEIGHTS,
  LR,
  STEPS_PER_TICK,
  TOTAL_ITERS,
  TICK_MS,
  NUDGE_STEP,
  trainSteps,
  lossOf,
  misclassifiedCount,
  boundarySegment,
  probabilityBands,
  probabilityAt,
  weightSize,
  distanceForProbability,
  CLASS0,
  CLASS1,
} from './decisionBoundaryData'

// ── plot geometry (a square plot over [-1, 1]^2, same convention as the
// activations figure) ──────────────────────────────────────────────────────
const T = 320
const PAD = 16
const PLOT = T - 2 * PAD
const px = (x) => PAD + ((x + 1) / 2) * PLOT
const py = (y) => PAD + (1 - (y + 1) / 2) * PLOT
const worldX = (viewX) => Math.max(-1, Math.min(1, ((viewX - PAD) / PLOT) * 2 - 1))
const worldY = (viewY) => Math.max(-1, Math.min(1, 2 * (1 - (viewY - PAD) / PLOT) - 1))

// The point whose probability the readout reports; point 7 sits closest to the line.
const DEFAULT_SELECTED = 6
const initialState = { points: INITIAL_POINTS, weights: ZERO_WEIGHTS, iter: 0, total: TOTAL_ITERS, running: true, selected: DEFAULT_SELECTED }

// Band shading: amber below 0.5, blue above, stronger the further the probability
// is from 0.5. Six bands, lowest probability first.
const BAND_STYLE = [
  { color: CLASS0, opacity: 0.42, label: 'below 0.1' },
  { color: CLASS0, opacity: 0.25, label: '0.1 to 0.25' },
  { color: CLASS0, opacity: 0.1, label: '0.25 to 0.5' },
  { color: CLASS1, opacity: 0.1, label: '0.5 to 0.75' },
  { color: CLASS1, opacity: 0.25, label: '0.75 to 0.9' },
  { color: CLASS1, opacity: 0.42, label: 'above 0.9' },
]

function reducer(state, action) {
  switch (action.type) {
    case 'TICK': {
      if (!state.running) return state
      const weights = trainSteps(state.weights, state.points, LR, STEPS_PER_TICK)
      const iter = Math.min(state.iter + STEPS_PER_TICK, state.total)
      return { ...state, weights, iter, running: iter < state.total }
    }
    case 'MOVE_POINT': {
      // moving a point restarts the timer, but weights carry over: the fit
      // resumes from where it was, chasing the moved point rather than
      // starting over from w = 0.
      const points = state.points.map((p) => (p.id === action.id ? { ...p, x: action.x, y: action.y } : p))
      return { ...state, points, iter: 0, total: TOTAL_ITERS, running: true, selected: action.id }
    }
    case 'SELECT':
      return state.selected === action.id ? state : { ...state, selected: action.id }
    case 'CONTINUE':
      // keep the current weights and run another full budget of steps
      return { ...state, total: state.total + TOTAL_ITERS, running: true }
    case 'REFIT':
      return { ...state, weights: ZERO_WEIGHTS, iter: 0, total: TOTAL_ITERS, running: true }
    case 'RESET':
      return { ...initialState }
    default:
      return state
  }
}

export default function DecisionBoundaryViz() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const svgRef = useRef(null)
  const draggingIdRef = useRef(null)
  // Training cadence through the shared paced-interval hook: a real setInterval,
  // not rAF. Each tick is a fixed batch of gradient steps; the run always stops
  // after exactly TOTAL_ITERS steps, and the shared animation-speed multiplier
  // paces the ticks (a mid-run change re-times the next tick).
  usePacedInterval(state.running, TICK_MS, () => dispatch({ type: 'TICK' }))

  const pointerToWorld = (clientX, clientY) => {
    const rect = svgRef.current.getBoundingClientRect()
    const viewX = ((clientX - rect.left) / rect.width) * T
    const viewY = ((clientY - rect.top) / rect.height) * T
    return { x: worldX(viewX), y: worldY(viewY) }
  }

  const dragTo = (id, clientX, clientY) => {
    const { x, y } = pointerToWorld(clientX, clientY)
    dispatch({ type: 'MOVE_POINT', id, x, y })
  }

  const onPointerDown = (id) => (e) => {
    draggingIdRef.current = id
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // ignore: capture is a nicety, drag still works without it
    }
    dragTo(id, e.clientX, e.clientY)
  }
  const onPointerMove = (id) => (e) => {
    if (draggingIdRef.current !== id) return
    dragTo(id, e.clientX, e.clientY)
  }
  const onPointerUp = (id) => (e) => {
    if (draggingIdRef.current !== id) return
    draggingIdRef.current = null
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId)
    } catch {
      // ignore
    }
  }

  // Keyboard equivalent of dragging: each point is a real, focusable element,
  // so Tab cycles through them (the point-picker) and arrow keys nudge
  // whichever one is focused.
  const onKeyDown = (p) => (e) => {
    let dx = 0
    let dy = 0
    if (e.key === 'ArrowLeft') dx = -NUDGE_STEP
    else if (e.key === 'ArrowRight') dx = NUDGE_STEP
    else if (e.key === 'ArrowUp') dy = NUDGE_STEP
    else if (e.key === 'ArrowDown') dy = -NUDGE_STEP
    else return
    e.preventDefault()
    const x = Math.max(-1, Math.min(1, p.x + dx))
    const y = Math.max(-1, Math.min(1, p.y + dy))
    dispatch({ type: 'MOVE_POINT', id: p.id, x, y })
  }

  const { weights, points, iter, total, running, selected } = state
  const { w1, w2, b } = weights
  const loss = lossOf(weights, points)
  const mis = misclassifiedCount(weights, points)

  const segment = boundarySegment(w1, w2, b)
  const bands = probabilityBands(weights)
  const selectedPoint = points.find((p) => p.id === selected)
  const selectedIndex = points.findIndex((p) => p.id === selected)
  const selectedProb = probabilityAt(weights, selectedPoint.x, selectedPoint.y)
  const toSvgPoints = (poly) => poly.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(' ')

  const equation = `${w1.toFixed(2)}x + ${w2.toFixed(2)}y + ${b.toFixed(2)} = 0`

  const controls = [
    { label: 'Train 200 more', onClick: () => dispatch({ type: 'CONTINUE' }), disabled: running },
    { label: 'Refit', onClick: () => dispatch({ type: 'REFIT' }) },
    { label: 'Reset', onClick: () => dispatch({ type: 'RESET' }) },
  ]

  const readouts = [
    { label: 'loss', value: loss.toFixed(4) },
    { label: 'iterations', value: `${iter}/${total}` },
    { label: 'misclassified', value: `${mis} of ${points.length}` },
    { label: 'weight size', value: weightSize(weights).toFixed(2) },
    { label: 'distance from line to 0.9', value: distanceForProbability(weights).toFixed(2) },
    { label: `class 1 probability at point ${selectedIndex + 1}`, value: selectedProb.toFixed(2) },
  ]

  const status = running ? 'Training' : `Stopped after ${total} steps`

  return (
    <Figure
      eyebrow="Classification"
      title="The line that learning draws"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Watch the shaded bands while the fit runs. When it stops, press Train 200 more a few times: what moves, and what does not? Then drag one point deep into the other class and let the fit finish. Press Train 200 more again and compare."
    >
      <div className={styles.plotWrap}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${T} ${T}`}
          className={styles.svg}
          style={{ touchAction: 'none' }}
          role="group"
          aria-label="14 points in two classes on a 2D plane, with a logistic regression decision boundary line fit live by gradient descent. Points are draggable and the boundary refits as they move."
        >
          <rect x={PAD} y={PAD} width={PLOT} height={PLOT} fill={PAPER} stroke={RULE} strokeWidth={1} />

          {/* bands of predicted probability: the further from the line, the stronger the shade */}
          {bands.map((band, i) =>
            band.polygon.length > 2 ? (
              <polygon key={BAND_STYLE[i].label} data-band={i} points={toSvgPoints(band.polygon)} fill={BAND_STYLE[i].color} opacity={BAND_STYLE[i].opacity} />
            ) : null,
          )}

          {/* the boundary line itself */}
          {segment && (
            <line
              x1={px(segment[0][0]).toFixed(1)}
              y1={py(segment[0][1]).toFixed(1)}
              x2={px(segment[1][0]).toFixed(1)}
              y2={py(segment[1][1]).toFixed(1)}
              stroke={INK}
              strokeWidth={1.6}
            />
          )}

          {points.map((p, idx) => (
            <circle
              key={p.id}
              cx={px(p.x).toFixed(1)}
              cy={py(p.y).toFixed(1)}
              r={6}
              fill={p.label ? CLASS1 : CLASS0}
              stroke={p.id === selected ? INK : '#ffffff'}
              strokeWidth={p.id === selected ? 2 : 1.2}
              data-selected={p.id === selected ? 'yes' : undefined}
              onFocus={() => dispatch({ type: 'SELECT', id: p.id })}
              className={styles.point}
              tabIndex={0}
              role="button"
              aria-label={`${p.label ? 'Class 1' : 'Class 0'} point ${idx + 1}. Drag or use arrow keys to move it.`}
              onPointerDown={onPointerDown(p.id)}
              onPointerMove={onPointerMove(p.id)}
              onPointerUp={onPointerUp(p.id)}
              onPointerCancel={onPointerUp(p.id)}
              onKeyDown={onKeyDown(p)}
            />
          ))}

          <rect x={PAD} y={PAD} width={PLOT} height={PLOT} fill="none" stroke={LINE} strokeWidth={1} />
        </svg>
      </div>

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: CLASS0 }} />
          class 0
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: CLASS1 }} />
          class 1
        </span>
      </div>
      <div className={shared.legend} data-testid="band-legend">
        <span className={styles.legendTitle}>shade: probability of class 1</span>
        {BAND_STYLE.map((band) => (
          <span key={band.label} className={shared.legendItem}>
            <span className={shared.swatch} style={{ background: band.color, opacity: Math.min(1, band.opacity * 2), borderColor: band.color }} />
            {band.label}
          </span>
        ))}
      </div>

      <p className={styles.equation}>{equation}</p>

      <p className={shared.caption}>
        Fit live in the browser: binary cross-entropy loss, full-batch gradient descent, learning rate {LR}, {STEPS_PER_TICK} steps per tick, {TOTAL_ITERS} steps per run. Weights start at w1 = 0.001 and w2 = b = 0 every time the run restarts from Refit or Reset; moving a point restarts the timer but keeps the current weights, so the fit resumes instead of starting over.
        The shading is the predicted probability of class 1, in six bands; the line is where it is
        exactly 0.5. Train 200 more keeps the current weights and runs another {TOTAL_ITERS} steps.
      </p>
    </Figure>
  )
}
