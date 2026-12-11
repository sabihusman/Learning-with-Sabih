'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { BUFFER_CAP, RESUME_SEC, TRACE_SECONDS, TRACE_STEPS, LADDER, ABR_MEDIUM_AT, ABR_HIGH_AT, simulateTrace } from './streamingData'
import { INK, FADE, ACCENT, OK, RULE, ERR_BG, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './StreamingBufferViz.module.css'

const PLAY_MS = 170
const MODES = [
  { key: 'fixed', label: 'Fixed quality' },
  { key: 'abr', label: 'Adaptive bitrate' },
]
const QUALITY_FILL = ['#c9d9ea', '#7fa3c7', '#2f5f8f'] // low, medium, high

// geometry
const VB_W = 600
const VB_H = 282
const X0 = 44
const X1 = 588
const sx = (t) => X0 + (t / TRACE_SECONDS) * (X1 - X0)
// buffer plot
const BUF_TOP = 22
const BUF_BOTTOM = 132
const by = (sec) => BUF_BOTTOM - (sec / BUFFER_CAP) * (BUF_BOTTOM - BUF_TOP)
// bandwidth plot
const BW_TOP = 160
const BW_BOTTOM = 226
const BW_MAX = 8
const wy = (mbps) => BW_BOTTOM - (mbps / BW_MAX) * (BW_BOTTOM - BW_TOP)
// quality strip
const Q_Y = 246
const Q_H = 12

const SVG_MIN_WIDTH = 420

export default function AbrTraceViz() {
  const [mode, setMode] = useState('fixed')
  const [step, setStep] = useState(0) // seconds revealed, 0..TRACE_SECONDS
  const [playing, setPlaying] = useState(false)

  const run = useMemo(() => simulateTrace(mode), [mode])
  const done = step >= TRACE_SECONDS
  const f = run.frames[step]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(TRACE_SECONDS, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }

  const controls = [
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), variant: 'primary', disabled: done },
    { label: 'Step 1 s', onClick: () => setStep((s) => Math.min(TRACE_SECONDS, s + 1)), disabled: done },
    { label: 'Run to end', onClick: () => { setPlaying(false); setStep(TRACE_SECONDS) }, disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]

  const q = LADDER[f.quality]
  const readouts = [
    { label: 'time', value: `${f.t} s` },
    { label: 'buffered', value: `${f.buffer.toFixed(1)} s` },
    { label: 'quality', value: `${q.label}, ${q.mbps} Mbps` },
    { label: 'stalls', value: f.stalls },
    { label: 'seconds frozen', value: f.stalledSeconds },
    { label: 'quality switches', value: f.switches },
  ]

  let status
  if (step === 0) status = `${mode === 'abr' ? 'Adaptive bitrate' : 'Fixed quality'}: 60 seconds of video over a network that dips twice. Press Play.`
  else if (done) status = `End of the trace: ${run.stalls} ${run.stalls === 1 ? 'stall' : 'stalls'}, ${run.stalledSeconds} seconds frozen, average quality ${run.meanMbps.toFixed(1)} Mbps.`
  else if (f.stalled) status = `${f.t} s: stalled. The buffer is empty and playback waits for ${RESUME_SEC} s of video.`
  else {
    const rate = f.mbps / q.mbps
    status = `${f.t} s: network ${f.mbps} Mbps, ${q.label} quality at ${q.mbps} Mbps, so each second downloads ${rate.toFixed(2)} s of video and plays 1 s.`
  }

  // buffer polyline over the revealed seconds
  const shown = run.frames.slice(0, step + 1)
  const line = shown.map((fr, i) => `${i === 0 ? 'M' : 'L'} ${sx(fr.t).toFixed(1)} ${by(fr.buffer).toFixed(1)}`).join(' ')
  // bandwidth step path for the whole trace
  const bw = TRACE_STEPS.map(([from, mbps], i) => {
    const to = i + 1 < TRACE_STEPS.length ? TRACE_STEPS[i + 1][0] : TRACE_SECONDS
    return `${i === 0 ? 'M' : 'L'} ${sx(from).toFixed(1)} ${wy(mbps).toFixed(1)} L ${sx(to).toFixed(1)} ${wy(mbps).toFixed(1)}`
  }).join(' ')

  return (
    <Figure
      eyebrow="Streaming"
      title="The buffer over time, with and without adaptive bitrate"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Play the trace at fixed quality and note where the buffer line reaches zero. Then switch to Adaptive bitrate and play it again: watch the quality strip step down in each dip, and compare stalls, seconds frozen, and average quality."
    >
      <div className={shared.group} role="group" aria-label="Quality rule">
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
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.traceSvg} style={{ minWidth: SVG_MIN_WIDTH }} role="img" aria-label={`Buffer level over ${TRACE_SECONDS} seconds. ${status}`}>
          {/* buffer plot */}
          <text x={X0} y={12} fontSize={9.5} fill={FADE} fontFamily={MONO} letterSpacing="0.1em">SECONDS OF VIDEO BUFFERED</text>
          {run.frames.slice(0, step).map((fr) =>
            fr.stalled ? <rect key={`st${fr.t}`} data-stalled={fr.t} x={sx(fr.t)} y={BUF_TOP} width={sx(fr.t + 1) - sx(fr.t)} height={BUF_BOTTOM - BUF_TOP} fill={ERR_BG} /> : null,
          )}
          <line x1={X0} y1={BUF_BOTTOM} x2={X1} y2={BUF_BOTTOM} stroke={RULE} />
          <line x1={X0} y1={BUF_TOP} x2={X0} y2={BUF_BOTTOM} stroke={RULE} />
          {[0, 5, 10].map((v) => (
            <text key={v} x={X0 - 6} y={by(v) + 3} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="end">{v}</text>
          ))}
          {mode === 'abr' &&
            [ABR_MEDIUM_AT, ABR_HIGH_AT].map((v) => (
              <g key={v}>
                <line x1={X0} y1={by(v)} x2={X1} y2={by(v)} stroke={FADE} strokeWidth={0.8} strokeDasharray="2 4" opacity={0.7} />
                <text x={X1} y={by(v) - 3} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="end">{v === ABR_HIGH_AT ? `high at ${v} s or more` : `medium at ${v} s or more`}</text>
              </g>
            ))}
          <path d={line} fill="none" stroke={OK} strokeWidth={2} />
          <circle cx={sx(f.t)} cy={by(f.buffer)} r={3.5} fill={f.stalled ? ACCENT : OK} stroke="#ffffff" strokeWidth={1.2} />

          {/* bandwidth plot */}
          <text x={X0} y={BW_TOP - 8} fontSize={9.5} fill={FADE} fontFamily={MONO} letterSpacing="0.1em">NETWORK, MEGABITS PER SECOND</text>
          <line x1={X0} y1={BW_BOTTOM} x2={X1} y2={BW_BOTTOM} stroke={RULE} />
          {LADDER.map((l) => (
            <g key={l.label}>
              <line x1={X0} y1={wy(l.mbps)} x2={X1} y2={wy(l.mbps)} stroke={FADE} strokeWidth={0.8} strokeDasharray="2 4" opacity={0.6} />
              <text x={X0 - 6} y={wy(l.mbps) + 3} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="end">{l.mbps}</text>
            </g>
          ))}
          <text x={X0 - 6} y={wy(BW_MAX) + 3} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="end">{BW_MAX}</text>
          <path d={bw} fill="none" stroke={INK} strokeWidth={1.6} />
          <line x1={sx(f.t)} y1={BUF_TOP} x2={sx(f.t)} y2={Q_Y + Q_H} stroke={ACCENT} strokeWidth={0.8} strokeDasharray="3 3" opacity={0.6} />

          {/* quality strip */}
          <text x={X0 - 6} y={Q_Y + 9} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="end">quality</text>
          {run.frames.slice(0, step).map((fr) => (
            <rect key={`q${fr.t}`} data-quality={fr.quality} x={sx(fr.t)} y={Q_Y} width={sx(fr.t + 1) - sx(fr.t) + 0.5} height={Q_H} fill={fr.stalled ? ERR_BG : QUALITY_FILL[fr.quality]} />
          ))}
          <rect x={X0} y={Q_Y} width={X1 - X0} height={Q_H} fill="none" stroke={RULE} />
          {[0, 15, 30, 45, 60].map((t) => (
            <text key={t} x={sx(t)} y={Q_Y + Q_H + 13} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="middle">{t} s</text>
          ))}
        </svg>
      </div>

      <div className={shared.legend}>
        {LADDER.map((l, i) => (
          <span key={l.label} className={shared.legendItem}>
            <span className={shared.swatch} style={{ background: QUALITY_FILL[i], borderColor: QUALITY_FILL[i] }} />
            {l.label}, {l.mbps} Mbps
          </span>
        ))}
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: ERR_BG, borderColor: ACCENT }} />
          stalled
        </span>
      </div>

      <p className={shared.caption}>
        A real simulation in one-second steps over a fixed, hand-built trace. Each second adds bandwidth divided by
        bitrate seconds of video and plays one, with the same stall and resume rule as the figure above and a
        10-second buffer limit. The adaptive rule looks only at the buffer level and can change quality every second;
        real players choose per chunk of a few seconds and also estimate the network&apos;s speed.
      </p>
    </Figure>
  )
}
