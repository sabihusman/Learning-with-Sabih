'use client'

import { useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { r2 } from './vizRound'
import { INK, FADE, ACCENT, ERR_BG, OK as OK_INK, OK_BG, BLUE, BLUE_BG, AMBER, AMBER_BG, AMBER_STROKE, RULE, PANEL, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import {
  TIMEOUT_MS,
  MAX_TICK,
  DEFAULTS,
  THRESHOLD_RANGE,
  COOLDOWN_RANGE,
  CLOSED,
  OPEN,
  OK,
  WAITED,
  initialState,
  toggleDependency,
  step,
  downTicks,
} from './circuitBreakerData'
// The drawing's sizing and the slider grid are the same as the message-queue figure's,
// so this figure uses that module instead of a copy of it.
import styles from './MessageQueueViz.module.css'

const PLAY_MS = 500

// Palette: green for a closed breaker and calls that succeeded, ACCENT red for
// an open breaker and calls that waited the timeout, amber for half-open and
// trial calls, blue for calls the open breaker failed fast.

// ── SVG geometry ────────────────────────────────────────────────────────────────
const VB_W = 460
const VB_H = 220

// the call path: caller box, breaker box, dependency box
const ROW_Y = 26
const ROW_H = 52
const BOX_W = 112
const CALLER_X = 8
const BREAKER_X = (VB_W - BOX_W) / 2
const DEP_X = VB_W - 8 - BOX_W

// strip of recent call outcomes
const STRIP_Y = 138
const STRIP_H = 22
const WINDOW = 20
const STRIP_X = 8
const STRIP_W = VB_W - 16
const CELL_W = STRIP_W / WINDOW

const BREAKER_STYLE = {
  closed: { fill: OK_BG, stroke: OK_INK, ink: OK_INK, label: 'CLOSED' },
  open: { fill: ERR_BG, stroke: ACCENT, ink: ACCENT, label: 'OPEN' },
  'half-open': { fill: AMBER_BG, stroke: AMBER_STROKE, ink: AMBER, label: 'HALF-OPEN' },
}

function cellStyle(h) {
  if (h.outcome === OK) return { fill: OK_BG, stroke: OK_INK, ink: OK_INK, mark: h.trial ? 'T' : 'ok' }
  if (h.outcome === WAITED) return { fill: ERR_BG, stroke: ACCENT, ink: ACCENT, mark: h.trial ? 'T' : '2s' }
  return { fill: BLUE_BG, stroke: BLUE, ink: BLUE, mark: 'x' }
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const seconds = (ms) => `${r2(ms / 1000)} s`

function Slider({ id, label, unit, value, range, onChange }) {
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
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

function describe(sim, settings) {
  if (sim.tick === 0) return 'The dependency is up and the breaker is closed. Press Step to make one call per tick.'
  if (sim.tick >= MAX_TICK) return `Stopped at tick ${MAX_TICK}. Press Reset to start again.`
  const { last } = sim
  let what
  if (last.trial && last.outcome === OK) what = 'The trial call succeeded, so the breaker closed.'
  else if (last.trial) what = `The trial call waited ${seconds(TIMEOUT_MS)} and failed, so the breaker opened again.`
  else if (last.outcome === OK) what = `The call went through and succeeded in ${last.ms} ms.`
  else if (last.outcome === WAITED)
    what =
      sim.breaker === OPEN
        ? `The call waited ${seconds(TIMEOUT_MS)} and failed: ${settings.threshold} failures in a row, so the breaker opened.`
        : `The call waited ${seconds(TIMEOUT_MS)} and failed: ${sim.failures} of ${settings.threshold} failures in a row.`
  else what = 'The open breaker failed the call fast, without calling the dependency.'
  let next
  if (sim.breaker === OPEN) next = ` Half-open in ${plural(sim.cooldown, 'tick', 'ticks')}.`
  else if (sim.breaker === CLOSED) next = ''
  else next = ' The next call is the trial.'
  return what + next
}

export default function CircuitBreakerViz() {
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

  const controls = [
    { label: 'Step', onClick: advance, variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Run', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: sim.tick === 0 && sim.depUp },
  ]

  const readouts = [
    { label: 'tick', value: sim.tick },
    { label: 'state', value: sim.breaker },
    { label: 'calls failed fast', value: sim.failedFast },
    { label: 'calls that waited', value: sim.waited },
    { label: 'time saved', value: seconds(sim.savedMs) },
  ]

  const bs = BREAKER_STYLE[sim.breaker]
  const recent = sim.history.slice(-WINDOW)
  const stripStart = recent.length > 0 ? recent[0].tick : 1
  const down = downTicks(sim)

  let breakerNote
  if (sim.breaker === OPEN) breakerNote = `cooldown ${sim.cooldown}`
  else if (sim.breaker === CLOSED) breakerNote = `fails ${sim.failures} of ${settings.threshold}`
  else breakerNote = 'next call is trial'

  return (
    <Figure
      eyebrow="Circuit breaker"
      title="A caller, a breaker and a dependency that can fail"
      controls={controls}
      speedControl
      status={describe(sim, settings)}
      readouts={readouts}
      tryThis={`Press Step a few times while the dependency is up, then press Fail dependency and keep stepping. Count how many calls wait ${seconds(TIMEOUT_MS)} before the breaker opens, and watch one trial call slip through each time the cooldown ends. Then press Restore dependency and step until the next trial closes the breaker.`}
    >
      <div className={shared.group}>
        <span className={shared.groupLabel}>dependency</span>
        <button
          type="button"
          className={shared.btn}
          data-variant={sim.depUp ? 'danger' : undefined}
          disabled={done}
          onClick={() => setSim((s) => toggleDependency(s))}
        >
          {sim.depUp ? 'Fail dependency' : 'Restore dependency'}
        </button>
      </div>

      <div className={styles.sliders}>
        <Slider id="cb-threshold" label="Threshold" unit="failures" value={settings.threshold} range={THRESHOLD_RANGE} onChange={set('threshold')} />
        <Slider id="cb-cooldown" label="Cooldown" unit="ticks" value={settings.cooldown} range={COOLDOWN_RANGE} onChange={set('cooldown')} />
      </div>

      <div className={shared.scroll}>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className={styles.svg}
          role="img"
          aria-label={`Tick ${sim.tick}. Breaker ${sim.breaker}. Dependency ${sim.depUp ? 'up' : 'down'}. ${sim.failedFast} calls failed fast, ${sim.waited} waited the timeout.`}
          data-testid="cb-drawing"
          data-breaker={sim.breaker}
        >
          {/* ── CALL PATH ──────────────────────────────────────────────────── */}
          <text x={CALLER_X} y={ROW_Y - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            CALLER
          </text>
          <rect x={CALLER_X} y={ROW_Y} width={BOX_W} height={ROW_H} rx={6} fill={PANEL} stroke={RULE} />
          <text x={CALLER_X + BOX_W / 2} y={ROW_Y + 21} fontSize={11} fill={INK} fontFamily={MONO} textAnchor="middle">
            1 call per tick
          </text>
          <text x={CALLER_X + BOX_W / 2} y={ROW_Y + 37} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {`${sim.succeeded} succeeded`}
          </text>

          <line x1={CALLER_X + BOX_W} x2={BREAKER_X} y1={ROW_Y + ROW_H / 2} y2={ROW_Y + ROW_H / 2} stroke={INK} strokeWidth={1.2} />
          <line
            x1={BREAKER_X + BOX_W}
            x2={DEP_X}
            y1={ROW_Y + ROW_H / 2}
            y2={ROW_Y + ROW_H / 2}
            stroke={sim.breaker === OPEN ? ACCENT : INK}
            strokeWidth={1.2}
            strokeDasharray={sim.breaker === OPEN ? '4 4' : undefined}
          />

          <text x={BREAKER_X} y={ROW_Y - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            BREAKER
          </text>
          <rect x={BREAKER_X} y={ROW_Y} width={BOX_W} height={ROW_H} rx={6} fill={bs.fill} stroke={bs.stroke} strokeWidth={1.5} />
          <text x={BREAKER_X + BOX_W / 2} y={ROW_Y + 21} fontSize={12} fill={bs.ink} fontFamily={MONO} textAnchor="middle" data-testid="cb-state">
            {bs.label}
          </text>
          <text x={BREAKER_X + BOX_W / 2} y={ROW_Y + 37} fontSize={11} fill={INK} fontFamily={MONO} textAnchor="middle">
            {breakerNote}
          </text>

          <text x={DEP_X} y={ROW_Y - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            DEPENDENCY
          </text>
          <rect
            x={DEP_X}
            y={ROW_Y}
            width={BOX_W}
            height={ROW_H}
            rx={6}
            fill={sim.depUp ? PANEL : ERR_BG}
            stroke={sim.depUp ? RULE : ACCENT}
          />
          <text x={DEP_X + BOX_W / 2} y={ROW_Y + 21} fontSize={11} fill={sim.depUp ? OK_INK : ACCENT} fontFamily={MONO} textAnchor="middle" data-testid="cb-dep">
            {sim.depUp ? 'up' : 'down'}
          </text>
          <text x={DEP_X + BOX_W / 2} y={ROW_Y + 37} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {sim.depUp ? '40 to 120 ms' : `times out at ${seconds(TIMEOUT_MS)}`}
          </text>

          <text x={VB_W / 2} y={ROW_Y + ROW_H + 22} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {`dependency down ${plural(down, 'tick', 'ticks')}: with no breaker, ${seconds(down * TIMEOUT_MS)} of waiting`}
          </text>

          {/* ── RECENT CALLS ───────────────────────────────────────────────── */}
          <text x={STRIP_X} y={STRIP_Y - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            {`LAST ${WINDOW} CALLS`}
          </text>
          {Array.from({ length: WINDOW }, (_, i) => (
            <rect
              key={`slot-${i}`}
              x={r2(STRIP_X + i * CELL_W + 0.75)}
              y={STRIP_Y}
              width={r2(CELL_W - 1.5)}
              height={STRIP_H}
              rx={2}
              fill="#ffffff"
              stroke={RULE}
            />
          ))}
          {recent.map((h, i) => {
            const c = cellStyle(h)
            const x = STRIP_X + i * CELL_W
            return (
              <g key={`call-${h.tick}`} data-outcome={h.outcome}>
                <rect
                  x={r2(x + 0.75)}
                  y={STRIP_Y}
                  width={r2(CELL_W - 1.5)}
                  height={STRIP_H}
                  rx={2}
                  fill={h.trial ? AMBER_BG : c.fill}
                  stroke={h.trial ? AMBER_STROKE : c.stroke}
                />
                <text x={r2(x + CELL_W / 2)} y={STRIP_Y + 15} fontSize={10} fill={h.trial ? AMBER : c.ink} fontFamily={MONO} textAnchor="middle">
                  {c.mark}
                </text>
              </g>
            )
          })}
          <text x={STRIP_X} y={STRIP_Y + STRIP_H + 14} fontSize={11} fill={FADE} fontFamily={MONO}>
            {`tick ${stripStart}`}
          </text>
          <text x={STRIP_X + STRIP_W} y={STRIP_Y + STRIP_H + 14} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="end">
            {`tick ${stripStart + WINDOW - 1}`}
          </text>
          <text x={VB_W / 2} y={VB_H - 6} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle">
            ok succeeded · 2s waited and failed · x failed fast · T trial
          </text>
        </svg>
      </div>

      <p className={shared.caption}>
        Every number comes from the tick-by-tick simulation: one call per tick, a healthy call taking 40 to 120 ms from a
        seeded generator, and a call to a down dependency waiting the full {seconds(TIMEOUT_MS)} timeout before it fails.
        Time saved counts only the calls the open breaker refused while the dependency was down, since each of those
        would otherwise have waited the timeout. Real breakers usually count failures over a time window rather than in a
        row, and may let a few trial calls through instead of one; this figure keeps the simplest version of each rule.
      </p>
    </Figure>
  )
}
