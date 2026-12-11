'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { DOMAIN, OLD_IP, NEW_IP, PROP_TTLS, PROP_TTL_DEFAULT, PROP_CHANGE_AT, PROP_MINUTES, PROP_RESOLVERS, propagation } from './dnsData'
import { INK, FADE, ACCENT, OK, BLUE, RULE, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './DnsViz.module.css'

const PLAY_MS = 420

// geometry
const VB_W = 600
const VB_H = 172
const LABEL_W = 112
const RIGHT = 12
const COLS = PROP_MINUTES + 1
const CELL_W = (VB_W - LABEL_W - RIGHT) / COLS
const ROW_H = 24
const ROW_GAP = 14
const TOP = 34
const cellX = (t) => LABEL_W + t * CELL_W
const rowY = (i) => TOP + i * (ROW_H + ROW_GAP)
const SVG_MIN_WIDTH = 440

const ROWS = [{ id: 'auth', label: 'authoritative' }, ...PROP_RESOLVERS.map((r) => ({ id: r.id, label: `resolver ${r.id}` }))]
const fillFor = (ip) => (ip === NEW_IP ? OK : BLUE)
const short = (ip) => (ip ? `.${ip.split('.').pop()}` : 'not asked yet')

export default function DnsPropagationViz() {
  const [ttl, setTtl] = useState(PROP_TTL_DEFAULT)
  const [step, setStep] = useState(0) // current minute, 0..PROP_MINUTES
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => propagation(ttl), [ttl])
  const done = step >= PROP_MINUTES
  const f = frames[step]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(PROP_MINUTES, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(PROP_MINUTES, s + 1)), variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'minute', value: f.t },
    { label: 'record now', value: short(f.auth) },
    { label: 'resolver A answers', value: short(f.resolvers.A.answer) },
    { label: 'resolver B answers', value: short(f.resolvers.B.answer) },
    { label: 'old answers since the change', value: `A ${f.stale.A}, B ${f.stale.B}` },
  ]

  const answerOf = (rowId, fr) => (rowId === 'auth' ? fr.auth : fr.resolvers[rowId].answer)

  // one sentence for what happened this minute
  const fetchedNow = PROP_RESOLVERS.filter((r) => f.resolvers[r.id].fetched).map((r) => r.id)
  let status
  if (f.t === 0) status = `Minute 0: resolver A fetches ${DOMAIN} and caches ${short(OLD_IP)} for ${ttl} minutes. Step forward.`
  else if (f.t === PROP_CHANGE_AT) status = `Minute ${f.t}: the owner changes the record to ${short(NEW_IP)}. Nothing is sent to any resolver; both go on answering ${short(OLD_IP)} from their caches.`
  else if (fetchedNow.length) {
    const id = fetchedNow[0]
    const got = f.resolvers[id].answer
    const first = PROP_RESOLVERS.find((r) => r.id === id).firstAsk === f.t
    status = first
      ? `Minute ${f.t}: resolver ${id} is asked for the first time, fetches the record, and caches ${short(got)} until minute ${f.resolvers[id].expiresAt}.`
      : `Minute ${f.t}: resolver ${id}'s copy has expired, so it asks again and caches ${short(got)} until minute ${f.resolvers[id].expiresAt}.`
  } else {
    const olds = PROP_RESOLVERS.filter((r) => f.resolvers[r.id].answer === OLD_IP && f.auth === NEW_IP).map((r) => r.id)
    status =
      olds.length === 2
        ? `Minute ${f.t}: both resolvers still answer ${short(OLD_IP)} from cache.`
        : olds.length === 1
          ? `Minute ${f.t}: resolver ${olds[0]} still answers ${short(OLD_IP)}; the other already has ${short(NEW_IP)}. Two users can get different answers.`
          : f.auth === NEW_IP
            ? `Minute ${f.t}: every resolver now answers ${short(NEW_IP)}.`
            : `Minute ${f.t}: the record is unchanged and the resolvers answer from cache.`
  }

  return (
    <Figure
      eyebrow="DNS"
      title="One change, two caches"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Play it at a TTL of 10 minutes and note the minute each resolver switches to the new address. Then try 5 and 20. For how long after the change can two users get different answers?"
    >
      <div className={shared.group} role="group" aria-label="TTL of the record">
        <span className={shared.groupLabel}>record TTL</span>
        {PROP_TTLS.map((v) => (
          <button
            key={v}
            type="button"
            className={shared.btn}
            aria-pressed={v === ttl}
            onClick={() => {
              if (v === ttl) return
              restart()
              setTtl(v)
            }}
          >
            {v} min
          </button>
        ))}
      </div>

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.propSvg} style={{ minWidth: SVG_MIN_WIDTH }} role="img" aria-label={`Answers given each minute by the authoritative server and two resolvers. ${status}`}>
          <text x={LABEL_W} y={12} fontSize={9.5} fill={FADE} fontFamily={MONO} letterSpacing="0.1em">
            WHAT EACH ONE ANSWERS, MINUTE BY MINUTE
          </text>
          {/* the change */}
          <line x1={cellX(PROP_CHANGE_AT)} y1={18} x2={cellX(PROP_CHANGE_AT)} y2={rowY(2) + ROW_H + 4} stroke={ACCENT} strokeWidth={1.2} strokeDasharray="4 3" />
          <text x={cellX(PROP_CHANGE_AT) + 4} y={27} fontSize={8.5} fill={ACCENT} fontFamily={MONO}>record changed</text>

          {ROWS.map((row, i) => (
            <g key={row.id} data-row={row.id}>
              <text x={LABEL_W - 8} y={rowY(i) + ROW_H / 2 + 3.5} fontSize={10} fill={INK} fontFamily={MONO} textAnchor="end">{row.label}</text>
              {frames.map((fr) => {
                const shown = fr.t <= step
                const ip = answerOf(row.id, fr)
                const fetched = row.id !== 'auth' && fr.resolvers[row.id].fetched
                const state = !shown || !ip ? 'empty' : ip === NEW_IP ? 'new' : 'old'
                return (
                  <g key={fr.t} data-cell={state} data-fetched={shown && fetched ? 'yes' : 'no'}>
                    <rect x={cellX(fr.t) + 0.6} y={rowY(i)} width={CELL_W - 1.2} height={ROW_H} rx={2} fill={state === 'empty' ? '#ffffff' : fillFor(ip)} fillOpacity={state === 'empty' ? 1 : 0.85} stroke={fr.t === step ? INK : RULE} strokeWidth={fr.t === step ? 1.6 : 0.8} />
                    {shown && fetched && <circle cx={cellX(fr.t) + CELL_W / 2} cy={rowY(i) + ROW_H / 2} r={3} fill="#ffffff" />}
                  </g>
                )
              })}
            </g>
          ))}
          {[0, 4, 8, 12, 16, 20, 24].map((t) => (
            <text key={t} x={cellX(t) + CELL_W / 2} y={rowY(2) + ROW_H + 16} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="middle">{t}</text>
          ))}
          <text x={LABEL_W - 8} y={rowY(2) + ROW_H + 16} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="end">minute</text>
        </svg>
      </div>

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: BLUE, borderColor: BLUE }} />
          old address, {short(OLD_IP)}
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: OK, borderColor: OK }} />
          new address, {short(NEW_IP)}
        </span>
        <span className={shared.legendItem}>white dot: the resolver fetched the record that minute</span>
      </div>

      <p className={shared.caption}>
        A real simulation in one-minute steps: each resolver answers from its cached copy until that copy&apos;s TTL
        runs out, then fetches whatever the authoritative server holds. Resolver A first fetched at minute 0 and
        resolver B at minute 3; a client asks each one every minute. The addresses are from a range reserved for
        documentation, and the TTLs are short so the whole story fits; real TTLs are often an hour or a day.
      </p>
    </Figure>
  )
}
