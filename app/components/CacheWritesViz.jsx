'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { WRITE_MODES, WRITE_TICKS, WRITE_AT, CRASH_AT, writeTimeline } from './cachingData'
import { INK, FADE, ACCENT, OK, OK_BG, ERR_BG, AMBER_BG, RULE, PANEL, MONO, AMBER_TEXT } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './CachingViz.module.css'

const PLAY_MS = 1200

// geometry
const VB_W = 460
const VB_H = 176
const TOK_W = 34
const TOK_H = 24
const TOK_GAP = 12
const TL_X = 26
const TL_Y = 26
const tokX = (i) => TL_X + i * (TOK_W + TOK_GAP)
const BOX_Y = 92
const BOX_W = 170
const BOX_H = 62
const CACHE_X = 36
const ORIGIN_X = VB_W - 36 - BOX_W

export default function CacheWritesViz() {
  const [mode, setMode] = useState('ttl')
  const [crash, setCrash] = useState(false)
  const [step, setStep] = useState(0) // 0 = before tick 0; k = after tick k - 1
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => writeTimeline(mode, crash), [mode, crash])
  const done = step >= WRITE_TICKS
  const f = step === 0 ? null : frames[step - 1]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(WRITE_TICKS, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(WRITE_TICKS, s + 1)), variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'stale reads', value: f ? f.staleReads : 0 },
    { label: 'origin reads', value: f ? f.originReads : 0 },
    { label: 'origin writes', value: f ? f.originWrites : 0 },
    { label: 'lost writes', value: f ? f.lostWrites : 0 },
  ]

  const status = f ? `Tick ${f.t}. ${f.note}` : 'The origin holds version 1 and the cache is empty. Step through 8 reads and one write, at tick 2.'

  const cache = f ? f.cache : null
  const origin = f ? f.origin : 1
  const cacheStale = !!cache && cache.version < origin
  const cacheAhead = !!cache && cache.version > origin

  return (
    <Figure
      eyebrow="Caching"
      title="When the data changes"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Run TTL only and count the stale reads after the write. Then run the other three and compare the four readouts. Finally turn on the crash and run write-back again: what happened to version 2?"
    >
      <div className={shared.group} role="group" aria-label="Write strategy">
        {WRITE_MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            className={shared.btn}
            aria-pressed={m.key === mode}
            onClick={() => {
              if (m.key === mode) return
              restart()
              setMode(m.key)
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className={shared.group}>
        <button
          type="button"
          className={shared.btn}
          aria-pressed={crash}
          onClick={() => {
            restart()
            setCrash((c) => !c)
          }}
        >
          Crash the cache at tick {CRASH_AT}
        </button>
      </div>

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.svg} role="img" aria-label={`Cache and origin for one key. ${status}`}>
          <text x={TL_X} y={14} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">
            ONE KEY, TICK BY TICK: R = READ, W = WRITE VERSION 2
          </text>
          {frames.map((fr, i) => {
            const isCurrent = f && i === f.t
            const past = f && i < f.t
            const isWrite = i === WRITE_AT
            const bg = !isCurrent ? '#ffffff' : fr.stale ? ERR_BG : isWrite ? AMBER_BG : OK_BG
            const stroke = past && fr.stale ? ACCENT : !isCurrent ? RULE : fr.stale ? ACCENT : isWrite ? ACCENT : OK
            return (
              <g key={i} opacity={past ? 0.4 : 1} data-tick={i} data-stale={fr.stale && (past || isCurrent) ? 'yes' : 'no'}>
                <rect x={tokX(i)} y={TL_Y} width={TOK_W} height={TOK_H} rx={6} fill={bg} stroke={stroke} strokeWidth={isCurrent ? 1.8 : 1} />
                <text x={tokX(i) + TOK_W / 2} y={TL_Y + TOK_H / 2 + 4} fontSize={12} fill={INK} fontFamily={MONO} fontWeight={isCurrent ? 700 : 500} textAnchor="middle">
                  {isWrite ? 'W' : 'R'}
                </text>
                <text x={tokX(i) + TOK_W / 2} y={TL_Y + TOK_H + 11} fontSize={8} fill={FADE} fontFamily={MONO} textAnchor="middle">
                  {crash && i === CRASH_AT ? `${i} crash` : i}
                </text>
              </g>
            )
          })}

          {/* cache */}
          <text x={CACHE_X} y={BOX_Y - 6} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">CACHE</text>
          <rect x={CACHE_X} y={BOX_Y} width={BOX_W} height={BOX_H} rx={8} fill={!cache ? PANEL : cacheStale ? ERR_BG : cacheAhead ? AMBER_BG : OK_BG} stroke={!cache ? RULE : cacheStale ? ACCENT : cacheAhead ? ACCENT : OK} strokeWidth={1.4} strokeDasharray={cache ? undefined : '3 3'} />
          <text x={CACHE_X + BOX_W / 2} y={BOX_Y + 27} fontSize={14} fill={cache ? INK : FADE} fontFamily={MONO} fontWeight={700} textAnchor="middle">
            {cache ? `version ${cache.version}` : 'empty'}
          </text>
          <text x={CACHE_X + BOX_W / 2} y={BOX_Y + 46} fontSize={8.5} fill={cacheStale ? ACCENT : cacheAhead ? AMBER_TEXT : FADE} fontFamily={MONO} textAnchor="middle">
            {!cache ? '' : f && f.pending ? 'not yet written to the origin' : cacheStale ? `stale until tick ${cache.expiresAt}` : `expires at tick ${cache.expiresAt}`}
          </text>

          {/* origin */}
          <text x={ORIGIN_X} y={BOX_Y - 6} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">ORIGIN</text>
          <rect x={ORIGIN_X} y={BOX_Y} width={BOX_W} height={BOX_H} rx={8} fill="#ffffff" stroke={FADE} strokeWidth={1.4} />
          <text x={ORIGIN_X + BOX_W / 2} y={BOX_Y + 27} fontSize={14} fill={INK} fontFamily={MONO} fontWeight={700} textAnchor="middle">
            version {origin}
          </text>
          <text x={ORIGIN_X + BOX_W / 2} y={BOX_Y + 46} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="middle">
            the source of truth
          </text>
        </svg>
      </div>

      <p className={shared.caption}>
        This is a real simulation of one key over nine ticks: reads on every tick except tick {WRITE_AT}, which writes
        version 2. A cached copy lives 6 ticks, and write-back sends its write to the origin 3 ticks late. A read counts
        as stale when the cache answers with an older version than the origin holds. The numbers are small on purpose;
        real expiry times are seconds to hours.
      </p>
    </Figure>
  )
}
