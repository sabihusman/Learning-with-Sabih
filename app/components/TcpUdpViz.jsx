'use client'

import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import Figure from './Figure'
import { useAnimationSpeedRef } from './animationSpeed'
import { usePacedInterval } from './usePacedInterval'
import { prefersReducedMotion } from './motion'
import { INK, FADE, ACCENT, OK, OK_BG, ERR_BG, AMBER_TEXT, AMBER_STROKE, AMBER_BG, RULE, PANEL, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import {
  DEFAULT_LOSS_PCT,
  MAX_LOSS_PCT,
  PACKET_COUNT,
  initialState,
  step,
  setLoss,
  setProtocol,
  reset,
  isDone,
  sentCount,
  deliveredCount,
  lostCount,
  isInOrder,
  heldSeqs,
  totalTicks,
  streamOf,
} from './tcpUdpData'
import styles from './TcpUdpViz.module.css'

const PLAY_MS = 900

// Palette (vizPalette): ACCENT is a lost packet, OK an arrived / released one,
// AMBER a held packet waiting behind an earlier gap.
const HOLD = AMBER_STROKE
const HOLD_BG = AMBER_BG
const LINE = RULE
const PANEL_BG = PANEL

// ── SVG geometry ────────────────────────────────────────────────────────────────
const VB_W = 460
const VB_H = 184
// smallest raw font (the two uppercase labels); sets the mobile scroll floor
const MIN_FONT = 8.5
const SVG_MIN_WIDTH = Math.min(600, Math.ceil((7 * VB_W) / MIN_FONT))

const QUEUE_LABEL_Y = 10
const QUEUE_Y = 18
const QUEUE_H = 20
const QUEUE_GAP = 5
const QUEUE_MARGIN = 14

const NODE_W = 100
const NODE_H = 46
const NODE_Y = 54
const SENDER_X = 30
const RECEIVER_X = 330
const SENDER_CX = SENDER_X + NODE_W / 2
const RECEIVER_CX = RECEIVER_X + NODE_W / 2
const CHANNEL_Y = NODE_Y + NODE_H / 2
const CHANNEL_MX = (SENDER_X + NODE_W + RECEIVER_X) / 2

const SLOTS_LABEL_Y = 116
const SLOTS_Y = 124
const SLOTS_H = 24
const SLOTS_GAP = 6
const SLOTS_W = 42
const SLOTS_X0 = (VB_W - (PACKET_COUNT * SLOTS_W + (PACKET_COUNT - 1) * SLOTS_GAP)) / 2
const slotX = (i) => SLOTS_X0 + i * (SLOTS_W + SLOTS_GAP)

const clamp = (v) => Math.min(MAX_LOSS_PCT, Math.max(0, v))

export default function TcpUdpViz() {
  const [state, setState] = useState(() => initialState('TCP', DEFAULT_LOSS_PCT))
  const [playing, setPlaying] = useState(false)
  const svgRef = useRef(null)

  const done = isDone(state)
  const isPlaying = playing && !done
  const isUdp = state.protocol === 'UDP'
  const isQuic = state.protocol === 'QUIC'

  // Stable ref to the shared animation-speed multiplier: the flourish effect
  // reads it at fire time, so a speed change never replays the flourish.
  const speedRef = useAnimationSpeedRef()

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier.
  usePacedInterval(playing && !done, PLAY_MS, () => setState((s) => (isDone(s) ? s : step(s))))

  // Cosmetic flourish only: pulse the elements marked data-pulse (the acting
  // node and the in-flight token). Pure animation, no state change; skipped
  // entirely under reduced motion (the end state is the rendered state).
  useEffect(() => {
    if (!state.lastEvent || !svgRef.current) return
    if (prefersReducedMotion()) return
    const nodes = Array.from(svgRef.current.querySelectorAll('[data-pulse]'))
    if (nodes.length === 0) return
    animate(nodes, { opacity: [0.4, 1], duration: 450 / speedRef.current, ease: 'outQuad' })
  }, [state.cursor, state.lastEvent, speedRef])

  const onStep = () => setState((s) => (isDone(s) ? s : step(s)))
  const doReset = () => {
    setPlaying(false)
    setState((s) => reset(s))
  }
  const onLossChange = (v) => setState((s) => setLoss(s, clamp(v)))
  const onProtocol = (p) => setState((s) => setProtocol(s, p))

  // Native range arrows already move by 1; intercept Shift+Arrow to move by 5
  // so the whole interaction works without a mouse, matching the Percentiles
  // slider convention.
  const onSliderKeyDown = (e) => {
    if (!e.shiftKey) return
    let d = 0
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = 5
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = -5
    if (d !== 0) {
      e.preventDefault()
      onLossChange(state.lossPct + d)
    }
  }

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: doReset, disabled: state.cursor === 0 },
  ]

  const readouts = isUdp
    ? [
        { label: 'sent', value: sentCount(state) },
        { label: 'delivered', value: deliveredCount(state) },
        { label: 'lost', value: lostCount(state) },
        { label: 'in order', value: deliveredCount(state) === 0 ? '-' : isInOrder(state) ? 'yes' : 'no' },
      ]
    : [
        { label: 'sent', value: sentCount(state) },
        { label: 'delivered', value: deliveredCount(state) },
        { label: 'retransmits', value: state.retransmits },
        { label: 'time cost (ticks)', value: `${state.cursor}/${totalTicks(state)}` },
      ]

  const held = isUdp ? [] : heldSeqs(state)
  const status = statusFor(state, isUdp)

  return (
    <Figure
      eyebrow="TCP and UDP"
      title="Reliable, or fast"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="At 25 percent loss, run all three protocols to the end and compare what the application has received after the eighth send. Then set loss to 10 percent, where only one packet is dropped, and run TCP and QUIC again: which packets wait in each? At 0 percent, check that all three behave the same."
    >
      <div className={shared.group}>
        <span className={shared.groupLabel}>protocol</span>
        <button
          type="button"
          className={shared.btn}
          aria-pressed={state.protocol === 'TCP'}
          onClick={() => onProtocol('TCP')}
        >
          TCP
        </button>
        <button
          type="button"
          className={shared.btn}
          aria-pressed={state.protocol === 'UDP'}
          onClick={() => onProtocol('UDP')}
        >
          UDP
        </button>
        <button
          type="button"
          className={shared.btn}
          aria-pressed={state.protocol === 'QUIC'}
          onClick={() => onProtocol('QUIC')}
        >
          QUIC
        </button>
        <span className={`${shared.groupLabel} ${styles.lossLabel}`}>loss</span>
        <input
          type="range"
          className={`${shared.slider} ${styles.lossSlider}`}
          min={0}
          max={MAX_LOSS_PCT}
          step={1}
          value={state.lossPct}
          onChange={(e) => onLossChange(Number(e.target.value))}
          onKeyDown={onSliderKeyDown}
          aria-label="packet loss percent"
          aria-valuetext={`${state.lossPct} percent`}
        />
        <span className={styles.sliderValue}>{`${state.lossPct}%`}</span>
      </div>

      <div className={shared.scroll}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className={styles.svg}
        style={{ minWidth: SVG_MIN_WIDTH }}
        role="img"
        aria-label={`${state.protocol}, ${state.lossPct} percent loss. Sent ${sentCount(state)}, delivered ${deliveredCount(state)}${isUdp ? `, lost ${lostCount(state)}` : `, retransmits ${state.retransmits}`}.`}
      >
        {/* ── SEND QUEUE (fixed order, precomputed and reproducible) ───────── */}
        <text x={QUEUE_MARGIN} y={QUEUE_LABEL_Y} fontSize={8.5} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">
          SENDS (seeded, same drops both protocols)
        </text>
        {(() => {
          const n = state.queue.length
          const w = Math.min(40, (VB_W - 2 * QUEUE_MARGIN - (n - 1) * QUEUE_GAP) / n)
          const x0 = (VB_W - (n * w + (n - 1) * QUEUE_GAP)) / 2
          return state.queue.map((e, i) => {
            const executed = i < state.cursor
            const current = i === state.cursor - 1
            let bg = '#ffffff'
            let stroke = LINE
            if (executed) {
              if (e.lost) {
                bg = ERR_BG
                stroke = ACCENT
              } else if (e.retransmit) {
                bg = HOLD_BG
                stroke = HOLD
              } else {
                bg = OK_BG
                stroke = OK
              }
            }
            return (
              <g key={`ev-${i}`} opacity={executed && !current ? 0.65 : 1}>
                <rect
                  x={x0 + i * (w + QUEUE_GAP)}
                  y={QUEUE_Y}
                  width={w}
                  height={QUEUE_H}
                  rx={4}
                  fill={bg}
                  stroke={stroke}
                  strokeWidth={current ? 1.8 : 1}
                />
                <text
                  x={x0 + i * (w + QUEUE_GAP) + w / 2}
                  y={QUEUE_Y + QUEUE_H / 2 + 3.5}
                  fontSize={9.5}
                  fill={INK}
                  fontFamily={MONO}
                  fontWeight={e.retransmit ? 700 : 400}
                  textAnchor="middle"
                >
                  {e.retransmit ? `R${e.seq}` : e.seq}
                </text>
              </g>
            )
          })
        })()}

        {/* ── CHANNEL: SENDER -> RECEIVER ────────────────────────────────── */}
        <line x1={SENDER_X + NODE_W} y1={CHANNEL_Y} x2={RECEIVER_X} y2={CHANNEL_Y} stroke={FADE} strokeWidth={1.4} />
        {state.lastEvent && (
          <g data-pulse>
            {state.lastEvent.lost ? (
              <>
                <rect x={CHANNEL_MX - 15} y={CHANNEL_Y - 9} width={30} height={18} rx={4} fill={ERR_BG} stroke={ACCENT} strokeWidth={1.3} />
                <text x={CHANNEL_MX} y={CHANNEL_Y + 3.5} fontSize={9.5} fill={ACCENT} fontFamily={MONO} fontWeight={700} textAnchor="middle">
                  {`${state.lastEvent.seq} ×`}
                </text>
              </>
            ) : (
              <>
                <rect x={CHANNEL_MX - 15} y={CHANNEL_Y - 9} width={30} height={18} rx={4} fill={OK_BG} stroke={OK} strokeWidth={1.3} />
                <text x={CHANNEL_MX} y={CHANNEL_Y + 3.5} fontSize={9.5} fill={OK} fontFamily={MONO} fontWeight={700} textAnchor="middle">
                  {state.lastEvent.retransmit ? `R${state.lastEvent.seq}` : state.lastEvent.seq}
                </text>
              </>
            )}
          </g>
        )}

        {/* ── SENDER / RECEIVER ──────────────────────────────────────────── */}
        <g>
          <rect data-pulse={state.lastEvent ? true : undefined} x={SENDER_X} y={NODE_Y} width={NODE_W} height={NODE_H} rx={8} fill={PANEL_BG} stroke={LINE} strokeWidth={1} />
          <text x={SENDER_X + 10} y={NODE_Y + 15} fontSize={9.5} fill={INK} fontFamily={MONO} fontWeight={700}>
            SENDER
          </text>
          <text x={SENDER_CX} y={NODE_Y + 34} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {senderLine(state)}
          </text>
        </g>
        <g>
          <rect data-pulse={state.lastEvent ? true : undefined} x={RECEIVER_X} y={NODE_Y} width={NODE_W} height={NODE_H} rx={8} fill={PANEL_BG} stroke={LINE} strokeWidth={1} />
          <text x={RECEIVER_X + 10} y={NODE_Y + 15} fontSize={9.5} fill={INK} fontFamily={MONO} fontWeight={700}>
            RECEIVER
          </text>
          <text x={RECEIVER_CX} y={NODE_Y + 34} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {receiverLine(state, isUdp)}
          </text>
        </g>

        {/* ── RECEIVER SLOTS (one per final seq, the gaps-vs-holding contrast) ── */}
        <text x={SLOTS_X0} y={SLOTS_LABEL_Y} fontSize={8.5} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">
          {isUdp ? 'DELIVERED TO APPLICATION (gaps are permanent)' : isQuic ? 'RELEASED TO APPLICATION (in order within each stream)' : 'RELEASED TO APPLICATION (in order only)'}
        </text>
        {Array.from({ length: PACKET_COUNT }, (_, idx) => {
          const seq = idx + 1
          const sendTicked = state.cursor > idx // that seq's original send has been processed
          let bg = '#ffffff'
          let stroke = LINE
          let label = String(seq)
          let textColor = FADE
          if (isUdp) {
            if (state.delivered.includes(seq)) {
              bg = OK_BG
              stroke = OK
              textColor = OK
            } else if (sendTicked) {
              bg = ERR_BG
              stroke = ACCENT
              label = '×'
              textColor = ACCENT
            }
          } else if (state.released.includes(seq)) {
            bg = OK_BG
            stroke = OK
            textColor = OK
          } else if (held.includes(seq)) {
            bg = HOLD_BG
            stroke = HOLD
            textColor = AMBER_TEXT
          }
          return (
            <g key={`slot-${seq}`} data-seq={seq} data-slot={isUdp ? (state.delivered.includes(seq) ? 'delivered' : sendTicked ? 'gap' : 'pending') : state.released.includes(seq) ? 'released' : held.includes(seq) ? 'held' : 'pending'}>
              {isQuic && (
                <text x={slotX(idx) + SLOTS_W / 2} y={SLOTS_Y + SLOTS_H + 12} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="middle">
                  {`stream ${streamOf(seq)}`}
                </text>
              )}
              <rect x={slotX(idx)} y={SLOTS_Y} width={SLOTS_W} height={SLOTS_H} rx={5} fill={bg} stroke={stroke} strokeWidth={1.2} />
              <text x={slotX(idx) + SLOTS_W / 2} y={SLOTS_Y + SLOTS_H / 2 + 4} fontSize={10.5} fill={textColor} fontFamily={MONO} fontWeight={700} textAnchor="middle">
                {label}
              </text>
            </g>
          )
        })}
      </svg>
      </div>

      <p className={shared.caption}>
        A real simulation, heavily simplified: 8 fixed packets on a one-way
        channel, with no handshake, congestion control, or windowing, and
        acknowledgements implied. Real TCP numbers bytes, not packets. A resend
        here always arrives and is placed after the original sends, so every
        run ends; a real connection can also give up with an error. In the QUIC
        model, odd packets carry stream A and even packets stream B. Loss is
        pseudo-random from a fixed seed, so each loss setting gives the same
        drops to all three protocols; real loss often comes in bursts.
      </p>
    </Figure>
  )
}

function senderLine(state) {
  if (!state.lastEvent) return 'idle'
  const { seq, retransmit } = state.lastEvent
  return retransmit ? `resent seq ${seq}` : `sent seq ${seq}`
}

function receiverLine(state, isUdp) {
  const e = state.lastEvent
  if (!e) return 'idle'
  if (e.lost) return `seq ${e.seq} lost`
  if (isUdp) return `seq ${e.seq} arrived`
  if (!state.released.includes(e.seq)) return `seq ${e.seq} holding`
  if (state.protocol === 'QUIC') return `stream ${streamOf(e.seq)} released`
  return `released through seq ${state.released[state.released.length - 1]}`
}

function statusFor(state, isUdp) {
  const e = state.lastEvent
  if (!e && state.protocol === 'QUIC') {
    return `QUIC, ${state.lossPct}% loss. Odd packets are stream A, even packets stream B. A drop is resent, and each stream waits only for its own missing packets.`
  }
  if (!e) {
    return isUdp
      ? `UDP, ${state.lossPct}% loss. Step through: every packet sends once, and a drop is just gone.`
      : `TCP, ${state.lossPct}% loss. Step through: a drop gets detected and resent, and the receiver holds anything out of order until the gap fills in.`
  }
  if (isUdp) {
    return e.lost ? `Packet ${e.seq} was dropped. UDP does not notice or recover: that sequence number is gone for good.` : `Packet ${e.seq} arrived and is delivered immediately, in whatever order it showed up.`
  }
  if (state.protocol === 'QUIC') {
    const st = streamOf(e.seq)
    const other = st === 'A' ? 'B' : 'A'
    if (e.lost) return `Packet ${e.seq}, stream ${st}, was dropped. QUIC will resend it, and only stream ${st} has to wait for it.`
    if (e.retransmit) return `Packet ${e.seq} arrived on retransmit. Whatever stream ${st} was holding behind it can now release.`
    if (heldSeqs(state).includes(e.seq)) return `Packet ${e.seq} arrived, but an earlier packet of stream ${st} is still missing, so it holds. Stream ${other} is not affected.`
    return `Packet ${e.seq}, stream ${st}, arrived and released: nothing earlier in stream ${st} is missing.`
  }
  if (e.lost) return `Packet ${e.seq} was dropped. TCP will detect the gap and resend it later.`
  if (e.retransmit) return `Packet ${e.seq} arrived on retransmit. Anything that was waiting behind it can now release.`
  const held = heldSeqs(state)
  if (held.includes(e.seq)) return `Packet ${e.seq} arrived, but an earlier packet is still missing, so it holds in the buffer rather than reaching the application out of order.`
  return `Packet ${e.seq} arrived and released to the application immediately.`
}
