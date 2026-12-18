'use client'

import Figure from './Figure'
import { useTickSim } from './useTickSim'
import StepSlider, { StepSliders } from './StepSlider'
import { INK, FADE, ACCENT, ERR_BG, OK, OK_BG, BLUE, BLUE_BG, RULE, PANEL, MUTED_BG, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import {
  RETRY_S,
  AMOUNT,
  KEY,
  MAX_ATTEMPTS,
  DEFAULTS,
  LOST_RANGE,
  TTL_RANGE,
  TTL_STEP,
  SEND,
  HANDLE,
  REPLY,
  initialState,
  isFinished,
  step,
  charged,
  responseText,
} from './idempotencyData'
import styles from './IdempotencyViz.module.css'

const PLAY_MS = 700

// Palette: blue for the request, green for a reply that arrives and for a
// stored result handed back, ACCENT red for a lost reply and for each extra
// charge after the first.

// ── SVG geometry ────────────────────────────────────────────────────────────────
const VB_W = 460
const VB_H = 252

const TOP = 26
const NODE_W = 120
const NODE_H = 62
const CLIENT_X = 8
const SERVER_X = VB_W - 8 - NODE_W
const LANE_REQ = TOP + 20
const LANE_REP = TOP + 46
const GAP_L = CLIENT_X + NODE_W
const GAP_R = SERVER_X

const LOWER = 112
const LOWER_H = 44
const CHARGE_X = (VB_W - NODE_W) / 2

const LIST_Y = 182
const ROW = 15

function Toggle({ label, on, onChange, testId }) {
  return (
    <div className={shared.group} data-testid={testId}>
      <span className={shared.groupLabel}>{label}</span>
      {[false, true].map((v) => (
        <button key={String(v)} type="button" className={shared.btn} aria-pressed={on === v} onClick={() => onChange(v)}>
          {v ? 'On' : 'Off'}
        </button>
      ))}
    </div>
  )
}

function arrowHead(x, y, dir, fill) {
  const d = dir * 7
  return <polygon points={`${x},${y} ${x - d},${y - 4} ${x - d},${y + 4}`} fill={fill} />
}

function describe(sim, settings) {
  const { last } = sim
  if (!last) {
    const lost = settings.lost === 0 ? 'no reply is lost' : `the first ${settings.lost === 1 ? 'reply is' : `${settings.lost} replies are`} lost`
    return `The client is about to send POST /charges for $${AMOUNT}, and ${lost}. Press Step.`
  }
  if (last.kind === SEND) {
    const again = last.attempt === 1 ? 'sends' : `heard nothing for ${RETRY_S} s, so it sends the same request again as`
    return `The client ${again} attempt ${last.attempt}${last.withKey ? `, with Idempotency-Key ${KEY}` : ', with no key'}.`
  }
  if (last.kind === HANDLE) {
    const purge = last.expired ? 'The stored result had expired and was deleted, so ' : ''
    if (last.replayed) return `The server finds key ${KEY} in its store and returns the stored result for ${last.chargeId} without charging again.`
    const n = sim.charges.length
    const why = settings.useKey && !settings.useStore ? ' The key arrived, but with no store the server cannot look it up.' : ''
    const saved = last.saved ? ` It stores the result under key ${KEY}.` : ''
    const charge = `${purge}${purge ? 'the' : 'The'} server charges the card: ${n === 1 ? 'the first charge' : `charge number ${n}`}, ${last.chargeId}.`
    return charge + saved + why
  }
  if (last.lost) return `The reply to attempt ${last.attempt} is lost. The client cannot tell whether the charge happened.`
  const n = sim.charges.length
  const tally = n === 1 ? `The card was charged once, $${AMOUNT}.` : `The card was charged ${n} times, $${charged(sim)} for one $${AMOUNT} purchase.`
  return `The reply arrives: ${responseText(last.response)}. ${tally}`
}

// The shared hook stops a run when sim.tick reaches maxTick. This run ends on
// its own instead, so a finished state carries tick = Infinity.
const withTick = (s) => ({ ...s, tick: isFinished(s) ? Infinity : s.events })
const initialSim = () => withTick(initialState())
const stepSim = (s, settings) => withTick(step(s, settings))

export default function IdempotencyViz() {
  const { settings, set, sim, playing, done, advance, togglePlay, reset } = useTickSim({
    defaults: DEFAULTS,
    initialState: initialSim,
    step: stepSim,
    maxTick: Infinity,
    playMs: PLAY_MS,
  })

  const controls = [
    { label: 'Step', onClick: advance, variant: 'primary', disabled: done },
    { label: playing ? 'Pause' : 'Run', onClick: togglePlay, disabled: done },
    { label: 'Reset', onClick: reset, disabled: sim.events === 0 },
  ]

  const delivered = sim.responses.filter((r) => !r.lost).length
  const readouts = [
    { label: 'time', value: `${sim.t} s` },
    { label: 'attempts sent', value: sim.attempt },
    { label: 'charges', value: sim.charges.length },
    { label: 'amount charged', value: `$${charged(sim)}` },
    { label: 'responses received', value: delivered },
  ]

  const { last } = sim
  const reqActive = last?.kind === SEND
  const repActive = last?.kind === REPLY
  const repLost = repActive && last.lost
  const extra = sim.charges.length > 1
  const storeOn = settings.useStore
  const stored = sim.stored

  let serverNote = 'waiting'
  if (last?.kind === HANDLE) serverNote = last.replayed ? 'returned stored' : `charged ${last.chargeId}`
  else if (sim.charges.length > 0) serverNote = `${sim.charges.length} charged`

  return (
    <Figure
      eyebrow="Idempotency"
      title="A payment request, a lost reply and a retry"
      controls={controls}
      speedControl
      status={describe(sim, settings)}
      readouts={readouts}
      tryThis={`Run it with both switches off and count the charges. Turn on the key alone and run again: nothing changes. Turn on the key store too, and the retries get the stored result. Then set the key to be kept for ${RETRY_S} s and watch an expired key let a retry charge again.`}
    >
      <Toggle label="idempotency key" on={settings.useKey} onChange={set('useKey')} testId="idem-key" />
      <Toggle label="server key store" on={settings.useStore} onChange={set('useStore')} testId="idem-store" />

      <StepSliders>
        <StepSlider id="idem-lost" label="Replies lost" unit={`of ${MAX_ATTEMPTS}`} value={settings.lost} range={LOST_RANGE} onChange={set('lost')} />
        <StepSlider id="idem-ttl" label="Key kept for" unit="s" value={settings.ttl} range={TTL_RANGE} step={TTL_STEP} onChange={set('ttl')} />
      </StepSliders>

      <div className={shared.scroll}>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className={styles.svg}
          role="img"
          aria-label={`${sim.attempt} attempts sent, ${sim.charges.length} charges, ${delivered} responses received.`}
          data-testid="idem-drawing"
          data-charges={sim.charges.length}
        >
          {/* ── CLIENT AND SERVER ──────────────────────────────────────────── */}
          <text x={CLIENT_X} y={TOP - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            CLIENT
          </text>
          <rect x={CLIENT_X} y={TOP} width={NODE_W} height={NODE_H} rx={6} fill={PANEL} stroke={RULE} />
          <text x={CLIENT_X + NODE_W / 2} y={TOP + 24} fontSize={11} fill={INK} fontFamily={MONO} textAnchor="middle">
            {`buy for $${AMOUNT}`}
          </text>
          <text x={CLIENT_X + NODE_W / 2} y={TOP + 42} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {settings.useKey ? `key ${KEY}` : 'no key'}
          </text>

          <text x={SERVER_X} y={TOP - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            SERVER
          </text>
          <rect x={SERVER_X} y={TOP} width={NODE_W} height={NODE_H} rx={6} fill={PANEL} stroke={RULE} />
          <text x={SERVER_X + NODE_W / 2} y={TOP + 24} fontSize={11} fill={INK} fontFamily={MONO} textAnchor="middle">
            POST /charges
          </text>
          <text x={SERVER_X + NODE_W / 2} y={TOP + 42} fontSize={11} fill={FADE} fontFamily={MONO} textAnchor="middle" data-testid="idem-server">
            {serverNote}
          </text>

          {/* request lane, client to server */}
          <line x1={GAP_L} x2={GAP_R - 7} y1={LANE_REQ} y2={LANE_REQ} stroke={reqActive ? BLUE : RULE} strokeWidth={reqActive ? 2 : 1.2} />
          {arrowHead(GAP_R, LANE_REQ, 1, reqActive ? BLUE : RULE)}
          <text x={(GAP_L + GAP_R) / 2} y={LANE_REQ - 5} fontSize={10} fill={reqActive ? BLUE : FADE} fontFamily={MONO} textAnchor="middle">
            {sim.attempt > 0 ? `attempt ${sim.attempt}` : 'request'}
          </text>

          {/* reply lane, server to client */}
          <line
            x1={GAP_R}
            x2={GAP_L + 7}
            y1={LANE_REP}
            y2={LANE_REP}
            stroke={repLost ? ACCENT : repActive ? OK : RULE}
            strokeWidth={repActive ? 2 : 1.2}
            strokeDasharray={repLost ? '4 4' : undefined}
          />
          {arrowHead(GAP_L, LANE_REP, -1, repLost ? ACCENT : repActive ? OK : RULE)}
          <text
            x={(GAP_L + GAP_R) / 2}
            y={LANE_REP + 14}
            fontSize={10}
            fill={repLost ? ACCENT : repActive ? OK : FADE}
            fontFamily={MONO}
            textAnchor="middle"
            data-testid="idem-reply"
          >
            {repActive ? (last.lost ? 'reply lost' : responseText(last.response)) : 'reply'}
          </text>

          {/* ── CHARGES AND KEY STORE ──────────────────────────────────────── */}
          <text x={CHARGE_X} y={LOWER - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            CARD
          </text>
          <rect
            x={CHARGE_X}
            y={LOWER}
            width={NODE_W}
            height={LOWER_H}
            rx={6}
            fill={extra ? ERR_BG : sim.charges.length ? OK_BG : PANEL}
            stroke={extra ? ACCENT : sim.charges.length ? OK : RULE}
          />
          <text
            x={CHARGE_X + NODE_W / 2}
            y={LOWER + 27}
            fontSize={12}
            fill={extra ? ACCENT : INK}
            fontFamily={MONO}
            textAnchor="middle"
            data-testid="idem-charged"
          >
            {`$${charged(sim)} charged`}
          </text>

          <text x={SERVER_X} y={LOWER - 8} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            KEY STORE
          </text>
          <rect
            x={SERVER_X}
            y={LOWER}
            width={NODE_W}
            height={LOWER_H}
            rx={6}
            fill={storeOn ? BLUE_BG : MUTED_BG}
            stroke={storeOn ? BLUE : RULE}
            strokeDasharray={storeOn ? undefined : '3 3'}
          />
          <text x={SERVER_X + NODE_W / 2} y={LOWER + 19} fontSize={11} fill={storeOn ? INK : FADE} fontFamily={MONO} textAnchor="middle" data-testid="idem-store-text">
            {!storeOn ? 'off' : stored ? `${KEY} → ${stored.response.chargeId}` : 'empty'}
          </text>
          <text x={SERVER_X + NODE_W / 2} y={LOWER + 34} fontSize={10} fill={FADE} fontFamily={MONO} textAnchor="middle">
            {storeOn ? `kept ${settings.ttl} s` : 'nothing kept'}
          </text>
          <line x1={SERVER_X + NODE_W / 2} x2={SERVER_X + NODE_W / 2} y1={TOP + NODE_H} y2={LOWER} stroke={storeOn ? BLUE : RULE} strokeDasharray="2 3" />

          {/* ── WHAT THE CLIENT HEARD ──────────────────────────────────────── */}
          <text x={CLIENT_X} y={LIST_Y - 10} fontSize={11} fill={FADE} fontFamily={MONO} letterSpacing="0.08em">
            RESPONSES
          </text>
          {Array.from({ length: MAX_ATTEMPTS }, (_, i) => {
            const r = sim.responses[i]
            const y = LIST_Y + i * ROW
            let text = '·'
            let fill = FADE
            if (r) {
              text = r.lost ? 'lost on the way back' : responseText(r.response)
              fill = r.lost ? ACCENT : OK
            }
            return (
              <g key={`resp-${i + 1}`} data-testid={`idem-resp-${i + 1}`}>
                <text x={CLIENT_X} y={y} fontSize={11} fill={FADE} fontFamily={MONO}>
                  {`attempt ${i + 1}, t = ${RETRY_S * i} s`}
                </text>
                <text x={CLIENT_X + 160} y={y} fontSize={11} fill={fill} fontFamily={MONO}>
                  {text}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </Figure>
  )
}
