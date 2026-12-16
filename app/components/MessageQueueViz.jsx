'use client'

import { useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { r2 } from './vizRound'
import { INK, FADE, ACCENT, ERR_BG, BLUE, BLUE_BG, AMBER, AMBER_BG, AMBER_STROKE, OK, RULE, PANEL, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import {
  BURST,
  MAX_TICK,
  DEFAULTS,
  PRODUCER_RANGE,
  CONSUMER_RANGE,
  CAPACITY_RANGE,
  MODES,
  initialState,
  requestBurst,
  step,
  depth,
  oldestWait,
} from './messageQueueData'
import styles from './MessageQueueViz.module.css'

const PLAY_MS = 450

// Palette: blue for messages waiting in the queue, amber for messages the
// producer is still holding, ACCENT for a full queue and dropped messages.

// ── SVG geometry ────────────────────────────────────────────────────────────────
const VB_W = 460
const VB_H = 250

// pipeline row: producer box, queue slots, consumer box
const ROW_Y = 22
const ROW_H = 36
const PROD_X = 8
const BOX_W = 72
const Q_X = 90
const Q_W = 280
const CONS_X = VB_W - 8 - BOX_W

// depth-over-time graph
const G_X = 34
const G_W = VB_W - G_X - 10
const G_Y = 98
const G_H = 120
const WINDOW = 60 // ticks shown on the graph
const Y_MAX = CAPACITY_RANGE[1]
const gx = (tick, start) => G_X + ((tick - start) / WINDOW) * G_W
const gy = (d) => G_Y + G_H - (Math.min(d, Y_MAX) / Y_MAX) * G_H

function Slider({ id, label, unit, value, range, step: stepSize = 1, onChange }) {
  return (
    <div className={styles.sliderRow}>
      <label htmlFor={id} className={styles.sliderLabel}>
        <span>{label}</span>
        <span className={styles.sliderValue}>{`${value} ${unit}`}</span>
      </label>
      <input
        id={id}
        className={shared.slider}
        type="range"
        min={range[0]}
        max={range[1]}
        step={stepSize}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

export default function MessageQueueViz() {
  const [settings, setSettings] = useState(DEFAULTS)
  const [sim, setSim] = useState(initialState)
  const [playing, setPlaying] = useState(false)

  const done = sim.tick >= MAX_TICK
  const advance = () => setSim((s) => (s.tick >= MAX_TICK ? s : step(s, settings)))
  usePacedInterval(playing && !done, PLAY_MS, advance)

  const set = (key) => (value) => setSettings((p) => ({ ...p, [key]: value }))
  const reset = () => {
    setPlaying(false)
    setSim(initialState())
  }

  const d = depth(sim)
  // capacity cannot be set below the messages already waiting
  const capMin = Math.max(CAPACITY_RANGE[0], Math.ceil(d / 5) * 5)
  const full = d >= settings.capacity
  const modeLabel = MODES.find((m) => m.id === settings.mode).label

  const controls = [
    { label: 'Step', onClick: advance, variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Run', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: sim.tick === 0 && !sim.burstPending },
  ]

  const readouts = [
    { label: 'tick', value: sim.tick },
    { label: 'depth', value: `${d} of ${settings.capacity}` },
    { label: 'delivered', value: sim.delivered },
    { label: 'dropped', value: sim.dropped },
    { label: 'producer blocked', value: `${sim.blockedTicks} ${sim.blockedTicks === 1 ? 'tick' : 'ticks'}` },
    { label: 'oldest wait', value: `${oldestWait(sim)} ${oldestWait(sim) === 1 ? 'tick' : 'ticks'}` },
  ]

  const gap = settings.producer - settings.consumer
  let status
  if (sim.tick === 0) status = `${modeLabel}. Press Step or Run to start the clock.`
  else if (done) status = `Stopped at tick ${MAX_TICK}. Press Reset to start again.`
  else if (sim.held > 0) status = `Queue full: the producer is blocked holding ${sim.held}.`
  else if (full && settings.mode === 'drop' && gap > 0) status = `Queue full: ${gap} dropped each tick while the gap lasts.`
  else if (gap > 0) status = `Producer is ${gap} a tick faster: the queue grows by ${gap} a tick.`
  else if (gap < 0 && d > settings.producer) status = `Consumer has ${-gap} a tick spare: the queue is draining.`
  else if (gap === 0 && d > settings.producer) status = `The rates are equal, so the backlog of ${d - settings.producer} stays where it is.`
  else status = 'The consumer keeps up: the queue holds steady.'
  if (sim.burstPending)
    status +=
      sim.held > 0
        ? ` A burst of ${BURST} arrives once the producer has handed over what it holds.`
        : ` A burst of ${BURST} arrives on the next tick.`

  // graph window: the last WINDOW ticks
  const start = Math.max(0, sim.tick - WINDOW)
  const points = []
  for (let t = start; t <= sim.tick; t += 1) points.push(`${r2(gx(t, start))},${r2(gy(sim.history[t]))}`)

  // queue slots, one per unit of capacity
  const slotW = Q_W / settings.capacity
  const slots = Array.from({ length: settings.capacity }, (_, i) => i)

  return (
    <Figure
      eyebrow="Message queues"
      title="A producer, a bounded queue and a consumer"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis={`Press Run with the starting settings and watch the depth sit at 3. Press Burst and watch the queue absorb ${BURST} extra messages and drain. Then set the producer to 5, press Reset and Run, and compare the dropped and producer blocked readouts in the two modes.`}
    >
      <div className={shared.group}>
        <span className={shared.groupLabel}>when full</span>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={shared.btn}
            aria-pressed={settings.mode === m.id}
            onClick={() => set('mode')(m.id)}
          >
            {m.label}
          </button>
        ))}
        <button
          type="button"
          className={shared.btn}
          data-variant="danger"
          disabled={sim.burstPending || done}
          onClick={() => setSim((s) => requestBurst(s))}
        >
          {`Burst +${BURST}`}
        </button>
      </div>

      <div className={styles.sliders}>
        <Slider id="mq-producer" label="Producer" unit="per tick" value={settings.producer} range={PRODUCER_RANGE} onChange={set('producer')} />
        <Slider id="mq-consumer" label="Consumer" unit="per tick" value={settings.consumer} range={CONSUMER_RANGE} onChange={set('consumer')} />
        <Slider id="mq-capacity" label="Capacity" unit="messages" value={settings.capacity} range={[capMin, CAPACITY_RANGE[1]]} step={5} onChange={set('capacity')} />
      </div>

      <div className={shared.scroll}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className={styles.svg}
        role="img"
        aria-label={`Tick ${sim.tick}. Queue depth ${d} of ${settings.capacity}. ${sim.delivered} delivered, ${sim.dropped} dropped, producer blocked for ${sim.blockedTicks} ticks.`}
        data-testid="mq-drawing"
        data-depth={d}
      >
        {/* ── PIPELINE ─────────────────────────────────────────────────────── */}
        <text x={PROD_X} y={ROW_Y - 7} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
          PRODUCER
        </text>
        <rect x={PROD_X} y={ROW_Y} width={BOX_W} height={ROW_H} rx={6} fill={sim.held > 0 ? AMBER_BG : PANEL} stroke={sim.held > 0 ? AMBER_STROKE : RULE} />
        <text x={PROD_X + BOX_W / 2} y={ROW_Y + 15} fontSize={11} fill={INK} fontFamily={MONO} textAnchor="middle">
          {`${settings.producer}/tick`}
        </text>
        <text x={PROD_X + BOX_W / 2} y={ROW_Y + 29} fontSize={11} fill={sim.held > 0 ? AMBER : FADE} fontFamily={MONO} textAnchor="middle" data-testid="mq-held">
          {sim.held > 0 ? `holds ${sim.held}` : 'sending'}
        </text>

        <text x={Q_X} y={ROW_Y - 7} fontSize={11} fill={full ? ACCENT : FADE} fontFamily={MONO} letterSpacing="0.08em">
          {full ? 'QUEUE (FULL)' : 'QUEUE'}
        </text>
        <text x={Q_X + Q_W} y={ROW_Y - 7} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="end">
          oldest leaves first ›
        </text>
        {slots.map((i) => {
          // slot 0 is drawn at the right, next to the consumer: the front of the queue
          const filled = i < d
          const x = Q_X + Q_W - (i + 1) * slotW
          return (
            <rect
              key={`slot-${i}`}
              x={r2(x + 0.75)}
              y={ROW_Y}
              width={r2(Math.max(slotW - 1.5, 1))}
              height={ROW_H}
              rx={2}
              fill={filled ? BLUE_BG : '#ffffff'}
              stroke={filled ? (full ? ACCENT : BLUE) : RULE}
              strokeWidth={1}
            />
          )
        })}

        <text x={CONS_X} y={ROW_Y - 7} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
          CONSUMER
        </text>
        <rect x={CONS_X} y={ROW_Y} width={BOX_W} height={ROW_H} rx={6} fill={PANEL} stroke={RULE} />
        <text x={CONS_X + BOX_W / 2} y={ROW_Y + 15} fontSize={11} fill={INK} fontFamily={MONO} textAnchor="middle">
          {`${settings.consumer}/tick`}
        </text>
        <text x={CONS_X + BOX_W / 2} y={ROW_Y + 29} fontSize={11} fill={OK} fontFamily={MONO} textAnchor="middle">
          {`${sim.delivered} done`}
        </text>
        {sim.dropped > 0 && (
          <g>
            <rect x={PROD_X} y={ROW_Y + ROW_H + 6} width={BOX_W} height={16} rx={3} fill={ERR_BG} stroke={ACCENT} strokeDasharray="2 2" />
            <text x={PROD_X + BOX_W / 2} y={ROW_Y + ROW_H + 17} fontSize={11} fill={ACCENT} fontFamily={MONO} textAnchor="middle">
              {`${sim.dropped} dropped`}
            </text>
          </g>
        )}

        {/* ── DEPTH OVER TIME ──────────────────────────────────────────────── */}
        <text x={G_X} y={G_Y - 6} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
          QUEUE DEPTH OVER TIME
        </text>
        <rect x={G_X} y={G_Y} width={G_W} height={G_H} fill="#ffffff" stroke={RULE} />
        {[0, 10, 20, 30].map((v) => (
          <g key={`y-${v}`}>
            <line x1={G_X} x2={G_X + G_W} y1={r2(gy(v))} y2={r2(gy(v))} stroke={RULE} strokeWidth={0.6} />
            <text x={G_X - 4} y={r2(gy(v) + 3.5)} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <line
          x1={G_X}
          x2={G_X + G_W}
          y1={r2(gy(settings.capacity))}
          y2={r2(gy(settings.capacity))}
          stroke={ACCENT}
          strokeWidth={1}
          strokeDasharray="4 3"
        />
        <text x={G_X + G_W - 4} y={r2(gy(settings.capacity) - 4)} fontSize={11} fill={ACCENT} fontFamily={MONO} textAnchor="end">
          capacity
        </text>
        {points.length > 1 && <polyline points={points.join(' ')} fill="none" stroke={BLUE} strokeWidth={1.8} strokeLinejoin="round" />}
        <circle cx={r2(gx(sim.tick, start))} cy={r2(gy(d))} r={3} fill={BLUE} />
        <text x={G_X} y={G_Y + G_H + 14} fontSize={11} fill={FADE} fontFamily={MONO}>
          {`tick ${start}`}
        </text>
        <text x={G_X + G_W} y={G_Y + G_H + 14} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="end">
          {`tick ${start + WINDOW}`}
        </text>
      </svg>
      </div>

      <p className={shared.caption}>
        Every number comes from the tick-by-tick simulation: the consumer takes the oldest waiting messages, then the
        producer adds its new ones, up to the capacity. Rates are whole messages per tick and nothing is random, so the
        same settings and presses always give the same run. Real brokers handle messages one at a time, often across
        many consumers, and store them durably, which this single queue does not model. A blocked producer makes nothing new on
        the tick it hands over what it held, so a full queue in block mode dips and refills. Capacity cannot be set below
        the messages already waiting; press Reset to start smaller.
      </p>
    </Figure>
  )
}
