'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { SPLIT_MODES, SPLIT_STEPS, SPLIT_DEPOSITS, splitBrainFrames } from './replicationData'
import { INK, FADE, ACCENT, OK, OK_BG, ERR_BG, AMBER_BG, AMBER_STROKE, RULE, PANEL, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './ReplicationViz.module.css'

const PLAY_MS = 1500

// geometry
const VB_W = 460
const VB_H = 214
const NODE_W = 124
const NODE_H = 58
const POS = {
  P: { x: 34, y: 86 },
  R1: { x: 302, y: 44 },
  R2: { x: 302, y: 132 },
}
const CLIENT = {
  A: { x: 34, y: 20, node: 'P' },
  B: { x: 302, y: 0, node: 'R1' },
}
const SPLIT_X = 230

const ROLE_STYLE = {
  primary: { fill: OK_BG, stroke: OK, label: 'primary: takes writes' },
  replica: { fill: PANEL, stroke: RULE, label: 'replica' },
  'read-only': { fill: AMBER_BG, stroke: AMBER_STROKE, label: 'refuses writes' },
}

const cxOf = (id) => POS[id].x + NODE_W / 2
const cyOf = (id) => POS[id].y + NODE_H / 2

export default function SplitBrainViz() {
  const [mode, setMode] = useState('unfenced')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const frames = useMemo(() => splitBrainFrames(mode), [mode])
  const done = step >= SPLIT_STEPS
  const f = frames[step]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(SPLIT_STEPS, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(SPLIT_STEPS, s + 1)), variant: 'primary', disabled: done },
    { label: 'Back', onClick: () => setStep((s) => Math.max(0, s - 1)), disabled: step === 0 },
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'nodes accepting writes', value: f.writers },
    { label: 'writes confirmed', value: f.acknowledged },
    { label: 'writes refused', value: f.refused },
    { label: 'confirmed writes lost', value: f.lost },
  ]

  const values = f.nodes.map((n) => n.value)
  const diverged = new Set(values).size > 1
  const refusedNow = f.event === 'writeA' && mode === 'majority'

  // a client's write is drawn on the step it happens
  const writeArrow = f.event === 'writeA' ? 'A' : f.event === 'writeB' ? 'B' : null

  return (
    <Figure
      eyebrow="Replication"
      title="A partition instead of a crash"
      controls={controls}
      speedControl
      status={f.note}
      readouts={readouts}
      tryThis="Step through with no protection and count the nodes accepting writes after the split. Watch what each side holds, and what happens to client A's deposit when the network heals. Then run it again with Majority required."
    >
      <div className={shared.group} role="group" aria-label="Protection">
        {SPLIT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={shared.btn}
            aria-pressed={m.id === mode}
            onClick={() => {
              if (m.id === mode) return
              restart()
              setMode(m.id)
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.splitSvg} role="img" aria-label={`Three database nodes. ${f.note}`}>
          <defs>
            <marker id="sb-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={INK} />
            </marker>
          </defs>

          {/* links between nodes */}
          {['R1', 'R2'].map((r) => (
            <line
              key={`link-${r}`}
              data-link={f.partitioned ? 'cut' : 'up'}
              x1={POS.P.x + NODE_W}
              y1={cyOf('P')}
              x2={POS[r].x}
              y2={cyOf(r)}
              stroke={f.partitioned ? ACCENT : FADE}
              strokeWidth={1.3}
              strokeDasharray={f.partitioned ? '2 5' : undefined}
              opacity={f.partitioned ? 0.55 : 1}
            />
          ))}
          <line x1={cxOf('R1')} y1={POS.R1.y + NODE_H} x2={cxOf('R2')} y2={POS.R2.y} stroke={FADE} strokeWidth={1.3} />
          {f.partitioned && (
            <g>
              <line x1={SPLIT_X} y1={8} x2={SPLIT_X} y2={VB_H - 18} stroke={ACCENT} strokeWidth={1.4} strokeDasharray="6 4" />
              <text x={SPLIT_X} y={VB_H - 6} fontSize={8.5} fill={ACCENT} fontFamily={MONO} textAnchor="middle">network split</text>
            </g>
          )}

          {/* clients */}
          {Object.entries(CLIENT).map(([id, c]) => {
            const active = writeArrow === id
            const refused = id === 'A' && refusedNow
            return (
              <g key={`client-${id}`} opacity={active ? 1 : 0.55}>
                <rect x={c.x} y={c.y} width={NODE_W} height={24} rx={12} fill="#ffffff" stroke={active ? INK : RULE} strokeWidth={active ? 1.5 : 1} />
                <text x={c.x + NODE_W / 2} y={c.y + 16} fontSize={9.5} fill={INK} fontFamily={MONO} textAnchor="middle">
                  {active ? `client ${id}: deposit ${SPLIT_DEPOSITS[id]}` : `client ${id}`}
                </text>
                {active && (
                  <g>
                    <line x1={c.x + NODE_W / 2} y1={c.y + 24} x2={cxOf(c.node)} y2={POS[c.node].y - 2} stroke={refused ? ACCENT : INK} strokeWidth={1.4} markerEnd="url(#sb-arrow)" strokeDasharray={refused ? '3 3' : undefined} />
                    <text x={c.x + NODE_W / 2 + 8} y={(c.y + 24 + POS[c.node].y) / 2 + 3} fontSize={9} fill={refused ? ACCENT : OK} fontFamily={MONO} fontWeight={700}>
                      {refused ? 'refused' : 'confirmed'}
                    </text>
                  </g>
                )}
              </g>
            )
          })}

          {/* nodes */}
          {f.nodes.map((n) => {
            const st = ROLE_STYLE[n.role]
            const odd = diverged && n.id === 'P'
            return (
              <g key={n.id} data-node={n.id} data-role={n.role} data-value={n.value}>
                <rect x={POS[n.id].x} y={POS[n.id].y} width={NODE_W} height={NODE_H} rx={8} fill={odd ? ERR_BG : st.fill} stroke={odd ? ACCENT : st.stroke} strokeWidth={n.role === 'replica' ? 1.1 : 1.8} />
                <text x={POS[n.id].x + 10} y={POS[n.id].y + 16} fontSize={10} fill={INK} fontFamily={MONO} fontWeight={700}>{n.id}</text>
                <text x={POS[n.id].x + NODE_W - 10} y={POS[n.id].y + 17} fontSize={13} fill={INK} fontFamily={MONO} fontWeight={700} textAnchor="end">{n.value}</text>
                <text x={POS[n.id].x + 10} y={POS[n.id].y + 36} fontSize={8.5} fill={FADE} fontFamily={MONO}>{st.label}</text>
                <text x={POS[n.id].x + 10} y={POS[n.id].y + 49} fontSize={8.5} fill={odd ? ACCENT : FADE} fontFamily={MONO}>{odd ? 'disagrees with R1, R2' : 'balance'}</text>
              </g>
            )
          })}
        </svg>
      </div>

      <p className={shared.caption}>
        A scripted scenario, with each node&apos;s value and role computed from the steps: one split, one promotion,
        two deposits, one heal. Real clusters detect a lost primary with timeouts, number each leadership term so that
        a stale primary can be recognized, and often stop it by force; with no protection, how the two histories are
        merged depends on the system, and discarding the old primary&apos;s writes is one common outcome.
      </p>
    </Figure>
  )
}
