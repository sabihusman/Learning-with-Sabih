'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { animate } from 'animejs'
import Figure from './Figure'
import { useAnimationSpeedRef } from './animationSpeed'
import { usePacedInterval } from './usePacedInterval'
import { STREAMS, POLICIES, CAPACITY, STREAM_LENGTH, simulate, hitRate, statusFor } from './cachingData'
import { INK, FADE, ACCENT, OK, OK_BG, ERR_BG, AMBER_BG, RULE, PANEL, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import { prefersReducedMotion } from './motion'
import styles from './CachingViz.module.css'

const PLAY_MS = 1300
const LAST_STEP = STREAM_LENGTH
const SLOT_ORDER = {
  lru: 'newest on the left',
  lfu: 'most used on the left',
  opt: 'needed soonest on the left',
}

// Palette: shared tokens. ACCENT marks an eviction or the leaving key, OK a hit
// served from the cache, AMBER_BG a key just fetched from the origin.
const FETCH_BG = AMBER_BG
const LINE = RULE
const PANEL_BG = PANEL

// ── SVG geometry ────────────────────────────────────────────────────────────────
// The three bands (stream, cache, origin) are stacked tightly: just enough gap
// between the cache and the origin for the fetch arrow and the eviction ghost to
// read at the steps where they appear, and no reserved blank space beyond that.
const VB_W = 460
const VB_H = 224

// Top: the request stream as a timeline of tokens.
const TOK_W = 26
const TOK_H = 22
const TOK_GAP = 10
const STREAM_X = 18
const STREAM_Y = 22
const tokenX = (i) => STREAM_X + i * (TOK_W + TOK_GAP)

// Middle: the CACHE service box and its three recency slots (newest on the left).
const CACHE_X = 70
const CACHE_Y = 66
const CACHE_W = 320
const CACHE_H = 66
const SLOT_W = 84
const SLOT_H = 34
const SLOT_GAP = 14
const SLOT_X0 = CACHE_X + 22
const SLOT_Y = CACHE_Y + 24
const slotX = (j) => SLOT_X0 + j * (SLOT_W + SLOT_GAP)
const CACHE_CX = CACHE_X + CACHE_W / 2

// Bottom: the ORIGIN service box (the slow store a miss must visit).
const ORIGIN_W = 168
const ORIGIN_H = 46
const ORIGIN_X = CACHE_CX - ORIGIN_W / 2
const ORIGIN_Y = 170
const ORIGIN_CX = ORIGIN_X + ORIGIN_W / 2

export default function CachingViz() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [streamKey, setStreamKey] = useState('recency')
  const [policy, setPolicy] = useState('lru')

  const STREAM = STREAMS[streamKey].keys
  // all three policies run over the same stream; the drawing shows the selected one
  const runs = useMemo(() => Object.fromEntries(POLICIES.map((p) => [p.key, simulate(p.key, STREAMS[streamKey].keys)])), [streamKey])
  const state = runs[policy][step]
  const policyLabel = POLICIES.find((p) => p.key === policy).label
  const done = step >= LAST_STEP
  const isPlaying = playing && !done

  const svgRef = useRef(null)

  // Stable ref to the shared animation-speed multiplier: the flourish effect
  // reads it at fire time, so a speed change never replays the flourish.
  const speedRef = useAnimationSpeedRef()

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(LAST_STEP, s + 1)))

  // Cosmetic flourish only: pulse the elements marked data-pulse (the current cache
  // slot and, on a miss, the origin fetch arrow) so each step's action registers.
  // Pure animation, no state change. Under reduced motion the elements simply
  // render at their resting (fully opaque) state.
  useEffect(() => {
    if (step === 0 || !svgRef.current) return
    if (prefersReducedMotion()) return
    const nodes = Array.from(svgRef.current.querySelectorAll('[data-pulse]'))
    if (nodes.length === 0) return
    animate(nodes, { opacity: [0.4, 1], duration: 520 / speedRef.current, ease: 'outQuad' })
  }, [step, speedRef])

  const onStep = () => setStep((s) => Math.min(LAST_STEP, s + 1))
  const reset = () => {
    setPlaying(false)
    setStep(0)
  }
  const selectStream = (key) => {
    if (key === streamKey) return
    reset()
    setStreamKey(key)
  }
  const status = statusFor(state, policy)

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]

  // Every readout is read from the real cache frame; origin fetches is kept beside
  // misses on purpose, because they are the same number: every miss is a trip to the
  // slow thing.
  const readouts = [
    { label: 'hits', value: state.hits },
    { label: 'misses', value: state.misses },
    { label: 'hit rate', value: `${hitRate(state)}%` },
    { label: 'origin fetches', value: state.misses },
  ]

  const isHit = state.event === 'hit'
  const frontTone = step === 0 ? null : isHit ? 'hit' : 'fetch'

  return (
    <Figure
      eyebrow="Caching"
      title="The cache remembers"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Step the first stream under LRU and watch what the arrival of E evicts. Switch to Optimal at the same step and compare. Then load Popularity shifts and watch LFU hold on to A long after anyone asks for it. The scoreboard runs all three policies on the same requests."
    >
      <div className={shared.group} role="group" aria-label="Request stream">
        {Object.entries(STREAMS).map(([key, st]) => (
          <button key={key} type="button" className={shared.btn} aria-pressed={key === streamKey} onClick={() => selectStream(key)}>
            {st.label}
          </button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Eviction policy">
        <span className={shared.groupLabel}>policy</span>
        {POLICIES.map((p) => (
          <button key={p.key} type="button" className={shared.btn} aria-pressed={p.key === policy} onClick={() => setPolicy(p.key)}>
            {p.label}
          </button>
        ))}
      </div>

      <div className={shared.scroll}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className={styles.svg}
        role="img"
        aria-label={`Caching, step ${step} of ${LAST_STEP}. ${state.hits} hits, ${state.misses} misses, hit rate ${hitRate(state)} percent. ${status}`}
      >
        <defs>
          <marker id="cache-fetch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={ACCENT} />
          </marker>
        </defs>

        {/* ── REQUEST STREAM (the timeline) ───────────────────────────────── */}
        <text x={STREAM_X} y={12} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">
          REQUEST STREAM
        </text>
        {STREAM.map((key, i) => {
          const isCurrent = i === state.index
          const isConsumed = i < state.index
          const bg = isCurrent ? (isHit ? OK_BG : FETCH_BG) : '#ffffff'
          const stroke = isCurrent ? (isHit ? OK : ACCENT) : LINE
          return (
            <g key={`req-${i}`} opacity={isConsumed ? 0.32 : 1}>
              <rect
                x={tokenX(i)}
                y={STREAM_Y}
                width={TOK_W}
                height={TOK_H}
                rx={6}
                fill={bg}
                stroke={stroke}
                strokeWidth={isCurrent ? 1.8 : 1}
              />
              <text
                x={tokenX(i) + TOK_W / 2}
                y={STREAM_Y + TOK_H / 2 + 4}
                fontSize={12}
                fill={INK}
                fontFamily={MONO}
                fontWeight={isCurrent ? 700 : 500}
                textAnchor="middle"
              >
                {key}
              </text>
            </g>
          )
        })}

        {/* request travelling into the cache: a dashed connector from the current
            token down to the cache box (only once the stream has started) */}
        {step > 0 && (
          <line
            x1={tokenX(state.index) + TOK_W / 2}
            y1={STREAM_Y + TOK_H}
            x2={CACHE_CX}
            y2={CACHE_Y}
            stroke={FADE}
            strokeWidth={1}
            strokeDasharray="3 3"
            strokeOpacity={0.6}
          />
        )}

        {/* ── THE CACHE (a service box with three recency slots) ──────────── */}
        <text x={CACHE_X} y={CACHE_Y - 6} fontSize={9} fill={FADE} fontFamily={MONO} letterSpacing="0.12em">
          CACHE
        </text>
        <text x={CACHE_X + CACHE_W} y={CACHE_Y - 6} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="end">
          {`${policyLabel}, capacity ${CAPACITY}, ${SLOT_ORDER[policy]}`}
        </text>
        <rect x={CACHE_X} y={CACHE_Y} width={CACHE_W} height={CACHE_H} rx={8} fill={PANEL_BG} stroke={LINE} strokeWidth={1} />

        {Array.from({ length: CAPACITY }).map((_, j) => {
          const slot = state.slots[j]
          const key = slot ? slot.key : undefined
          const filled = key !== undefined
          const sub = !filled ? '' : policy === 'lru' ? (j === 0 ? 'most recent' : j === state.slots.length - 1 && j > 0 ? 'least recent' : '') : slot.detail
          const isFront = filled && key === state.key
          const tone = isFront ? frontTone : null
          const slotBg = tone === 'hit' ? OK_BG : tone === 'fetch' ? FETCH_BG : '#ffffff'
          const slotStroke = tone === 'hit' ? OK : tone === 'fetch' ? ACCENT : LINE
          const pulse = isFront && tone ? { 'data-pulse': true } : {}
          return (
            <g key={`slot-${j}`}>
              <rect
                x={slotX(j)}
                y={SLOT_Y}
                width={SLOT_W}
                height={SLOT_H}
                rx={6}
                fill={filled ? slotBg : PANEL_BG}
                stroke={filled ? slotStroke : LINE}
                strokeWidth={isFront && tone ? 1.8 : 1}
                strokeDasharray={filled ? undefined : '3 3'}
                {...pulse}
              />
              {filled ? (
                <text x={slotX(j) + SLOT_W / 2} y={SLOT_Y + SLOT_H / 2 + 5} fontSize={14} fill={INK} fontFamily={MONO} fontWeight={700} textAnchor="middle">
                  {key}
                </text>
              ) : (
                <text x={slotX(j) + SLOT_W / 2} y={SLOT_Y + SLOT_H / 2 + 4} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="middle">
                  empty
                </text>
              )}
              <text x={slotX(j) + SLOT_W / 2} y={SLOT_Y + SLOT_H + 12} fontSize={7.5} fill={FADE} fontFamily={MONO} textAnchor="middle">
                {sub}
              </text>
            </g>
          )
        })}

        {/* the evicted key, shown leaving to the right in the error tone */}
        {state.evicted && (
          <g data-pulse>
            <rect x={CACHE_X + CACHE_W + 6} y={SLOT_Y} width={TOK_W + 6} height={SLOT_H} rx={6} fill={ERR_BG} stroke={ACCENT} strokeWidth={1.4} />
            <text x={CACHE_X + CACHE_W + 6 + (TOK_W + 6) / 2} y={SLOT_Y + SLOT_H / 2 + 5} fontSize={13} fill={ACCENT} fontFamily={MONO} fontWeight={700} textAnchor="middle">
              {state.evicted}
            </text>
            <text x={CACHE_X + CACHE_W + 6 + (TOK_W + 6) / 2} y={SLOT_Y + SLOT_H + 12} fontSize={7.5} fill={ACCENT} fontFamily={MONO} textAnchor="middle">
              evicted
            </text>
          </g>
        )}

        {/* ── THE ORIGIN (the slow store) ─────────────────────────────────── */}
        {/* fetch arrow from the origin up to the cache, drawn only on a miss */}
        {state.originFetch && (
          <line
            data-pulse
            x1={ORIGIN_CX}
            y1={ORIGIN_Y}
            x2={CACHE_CX}
            y2={CACHE_Y + CACHE_H}
            stroke={ACCENT}
            strokeWidth={1.6}
            markerEnd="url(#cache-fetch)"
          />
        )}
        <g opacity={state.originFetch ? 1 : 0.65}>
          <rect x={ORIGIN_X} y={ORIGIN_Y} width={ORIGIN_W} height={ORIGIN_H} rx={8} fill="#ffffff" stroke={FADE} strokeWidth={1.4} />
          <text x={ORIGIN_CX} y={ORIGIN_Y + 20} fontSize={11} fill={INK} fontFamily={MONO} fontWeight={700} textAnchor="middle">
            ORIGIN
          </text>
          <text x={ORIGIN_CX} y={ORIGIN_Y + 35} fontSize={8.5} fill={state.originFetch ? FADE : INK} fontFamily={MONO} textAnchor="middle">
            slow store, touched only on a miss
          </text>
        </g>
      </svg>
      </div>

      <div className={styles.board} role="table" aria-label="All three policies on this stream, after the current step">
        {POLICIES.map((p) => {
          const st = runs[p.key][step]
          return (
            <div key={p.key} className={styles.boardRow} role="row" data-policy={p.key} data-current={p.key === policy ? 'yes' : 'no'}>
              <span className={styles.boardName} role="cell">{p.label}</span>
              <span role="cell"><span className={styles.boardHolds}>holds </span>{st.slots.length ? st.slots.map((x) => x.key).sort().join(' ') : 'nothing'}</span>
              <span role="cell">{st.hits} {st.hits === 1 ? 'hit' : 'hits'}</span>
              <span role="cell">{hitRate(st)}%</span>
            </div>
          )
        })}
      </div>

      <p className={shared.caption}>
        Each policy is a real implementation run over the same fixed 12-request stream, capacity 3, and every count
        comes from its state. Both streams are hand-built to make one policy stumble. A count of uses is forgotten when
        its key is evicted, ties go to the least recently used key, and the optimal policy reads the rest of the stream,
        which no real cache can do. Here every miss is exactly one origin fetch.
      </p>
    </Figure>
  )
}
