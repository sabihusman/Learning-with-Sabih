'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { HERD, herdTimeline } from './cachingData'
import { INK, FADE, ACCENT, OK, AMBER_BG, RULE, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './CachingViz.module.css'

const PLAY_MS = 900
const MODES = [
  { key: 'none', label: 'No protection' },
  { key: 'coalesce', label: 'Coalesce misses' },
]

// geometry
const VB_W = 460
const VB_H = 168
const COL_W = 66
const COL_X = 34
const DOT_R = 9
const DOT_GAP = 26
const TOP = 34
const colX = (t) => COL_X + t * COL_W + COL_W / 2

const FILL = { hit: OK, fetch: ACCENT, wait: AMBER_BG }
const LETTER = { hit: '', fetch: 'F', wait: 'w' }

export default function CacheHerdViz() {
  const [mode, setMode] = useState('none')
  const [step, setStep] = useState(0) // ticks shown
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => herdTimeline(mode === 'coalesce'), [mode])
  const done = step >= HERD.ticks
  const shown = frames.slice(0, step)
  const last = shown[shown.length - 1]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(HERD.ticks, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }
  const count = (kind) => shown.reduce((n, fr) => n + fr.readers.filter((r) => r === kind).length, 0)

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(HERD.ticks, s + 1)), variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]
  const readouts = [
    { label: 'origin fetches', value: last ? last.originFetches : 0 },
    { label: 'answered from cache', value: count('hit') },
    { label: 'waited for a fetch', value: count('wait') },
  ]

  let status = `${HERD.readers} readers arrive on every tick. The cached copy expires at tick ${HERD.expiresAt}, and a fetch from the origin takes ${HERD.fetchTicks} ticks.`
  if (last) {
    const f = last.readers.filter((r) => r === 'fetch').length
    const w = last.readers.filter((r) => r === 'wait').length
    if (f + w === 0) status = `Tick ${last.t}: the copy is fresh, all ${HERD.readers} readers are answered from the cache.`
    else if (w === 0) status = `Tick ${last.t}: the copy is gone and no fetch has returned, so all ${f} readers go to the origin.`
    else if (f === 0) status = `Tick ${last.t}: a fetch is already in flight, so all ${w} readers wait for it.`
    else status = `Tick ${last.t}: the copy is gone. One reader fetches from the origin and ${w} wait for that one fetch.`
    if (done) status += ` Total: ${last.originFetches} origin ${last.originFetches === 1 ? 'fetch' : 'fetches'}.`
  }

  return (
    <Figure
      eyebrow="Caching"
      title="A hot key expires"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Play it with no protection and count the origin fetches for one expired key. Then switch to Coalesce misses and play it again."
    >
      <div className={shared.group} role="group" aria-label="Protection">
        {MODES.map((m) => (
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

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.svg} role="img" aria-label={`Readers per tick around the expiry of a hot key. ${status}`}>
          <text x={COL_X} y={14} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">
            {HERD.readers} READERS PER TICK
          </text>
          {frames.map((fr) => {
            const visible = fr.t < step
            return (
              <g key={fr.t} data-tick={fr.t}>
                {fr.readers.map((r, i) => (
                  <g key={i} data-reader={visible ? r : 'pending'}>
                    <circle cx={colX(fr.t)} cy={TOP + i * DOT_GAP} r={DOT_R} fill={visible ? FILL[r] : '#ffffff'} stroke={visible ? (r === 'wait' ? ACCENT : FILL[r]) : RULE} strokeWidth={1.2} />
                    {visible && LETTER[r] && (
                      <text x={colX(fr.t)} y={TOP + i * DOT_GAP + 3.5} fontSize={9} fill={r === 'fetch' ? '#ffffff' : INK} fontFamily={MONO} fontWeight={700} textAnchor="middle">
                        {LETTER[r]}
                      </text>
                    )}
                  </g>
                ))}
                <text x={colX(fr.t)} y={TOP + HERD.readers * DOT_GAP + 4} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="middle">
                  tick {fr.t}
                </text>
                {fr.t === HERD.expiresAt && (
                  <text x={colX(fr.t)} y={TOP + HERD.readers * DOT_GAP + 16} fontSize={8} fill={ACCENT} fontFamily={MONO} textAnchor="middle">
                    copy expires
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: OK, borderColor: OK }} />
          answered from the cache
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: ACCENT, borderColor: ACCENT }} />
          F: fetches from the origin
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: AMBER_BG, borderColor: ACCENT }} />
          w: waits for a fetch in flight
        </span>
      </div>

      <p className={shared.caption}>
        A real simulation of one key: 4 readers per tick for 6 ticks, an expiry at tick 2, and a 2-tick fetch. The
        numbers are tiny so every reader is visible; on a busy service the same window can hold thousands of requests.
      </p>
    </Figure>
  )
}
