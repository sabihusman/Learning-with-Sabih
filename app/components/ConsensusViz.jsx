'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { useTickSim } from './useTickSim'
import { MAJORITY, RUNS, SERVER_IDS, framesOf, leadersOf, lostWrites } from './consensusData'
import { INK, FADE, ACCENT, OK, OK_BG, AMBER_BG, AMBER_STROKE, BLUE, BLUE_BG, RULE, PANEL, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './ConsensusViz.module.css'

// geometry
const VB_W = 460
const TOP = 22
const ROW_H = 38
const ROW_GAP = 12
const BOX_W = 128
const LOG_X = 142
const CELL_W = 54
const CELL_GAP = 6
const ANSWER_X = 334
const VB_H = TOP + SERVER_IDS.length * (ROW_H + ROW_GAP)

const rowY = (i) => TOP + i * (ROW_H + ROW_GAP)
const cellX = (i) => LOG_X + i * (CELL_W + CELL_GAP)

const BOX = {
  leader: { fill: BLUE_BG, stroke: BLUE, width: 2 },
  candidate: { fill: PANEL, stroke: INK, width: 1.4, dash: '4 3' },
  follower: { fill: PANEL, stroke: RULE, width: 1.2 },
}

const orNone = (values) => values.join(', ') || 'none'

function Entry({ entry, index, y, known }) {
  return (
    <g data-entry={entry.value} data-known={known}>
      <rect x={cellX(index)} y={y + 3} width={CELL_W} height={ROW_H - 6} rx={5} fill={known ? OK_BG : AMBER_BG} stroke={known ? OK : AMBER_STROKE} strokeWidth={1.2} />
      <text x={cellX(index) + CELL_W / 2} y={y + 17} fontSize={11} fontWeight={700} fill={INK} fontFamily={MONO} textAnchor="middle">{entry.value}</text>
      <text x={cellX(index) + CELL_W / 2} y={y + 29} fontSize={8.5} fill={FADE} fontFamily={MONO} textAnchor="middle">term {entry.term}</text>
    </g>
  )
}

function Server({ id, server, y, answer }) {
  const box = BOX[server.role]
  const role = server.up ? server.role : 'crashed'
  return (
    <g data-server={id} data-role={role} data-term={server.term}>
      <g opacity={server.up ? 1 : 0.4}>
        <rect x={2} y={y} width={BOX_W} height={ROW_H} rx={7} fill={box.fill} stroke={box.stroke} strokeWidth={box.width} strokeDasharray={box.dash} />
        <text x={12} y={y + 23} fontSize={12} fontWeight={700} fill={INK} fontFamily={MONO}>{id}</text>
        <text x={36} y={y + 16} fontSize={9.5} fill={server.role === 'leader' ? BLUE : INK} fontFamily={MONO}>{role}</text>
        <text x={36} y={y + 29} fontSize={8.5} fill={FADE} fontFamily={MONO}>term {server.term}</text>
        {server.log.map((entry, i) => (
          <Entry key={entry.value} entry={entry} index={i} y={y} known={i < server.commit} />
        ))}
      </g>
      {answer && (
        <text data-answer={answer} x={ANSWER_X} y={y + 23} fontSize={10} fontWeight={700} fill={answer === 'yes' ? OK : ACCENT} fontFamily={MONO}>
          {answer === 'yes' ? 'vote: yes' : `no: ${answer}`}
        </text>
      )}
    </g>
  )
}

export default function ConsensusViz() {
  const [run, setRun] = useState(RUNS[0])
  const frames = useMemo(() => framesOf(run), [run])
  const { sim, setSim, playing, done, advance, togglePlay, reset } = useTickSim({
    initialState: () => ({ tick: 0 }),
    step: (s) => ({ tick: s.tick + 1 }),
    maxTick: frames.length - 1,
    playMs: 2600,
  })
  const { cluster, result, note } = frames[sim.tick]
  const splitY = cluster.side && rowY(cluster.side.length) - ROW_GAP / 2

  return (
    <Figure
      eyebrow="Consensus"
      title="Five servers, one log"
      controls={[
        { label: 'Step', onClick: advance, variant: 'primary', disabled: done },
        { label: 'Back', onClick: () => setSim((s) => ({ tick: s.tick - 1 })), disabled: sim.tick === 0 },
        { label: playing ? 'Pause' : 'Play', onClick: togglePlay, disabled: done },
        { label: 'Reset', onClick: reset, disabled: sim.tick === 0 },
      ]}
      speedControl
      status={note}
      readouts={[
        { label: 'leader', value: orNone(leadersOf(cluster)) },
        { label: 'majority', value: `${MAJORITY} of ${SERVER_IDS.length}` },
        { label: 'confirmed to a client', value: orNone(cluster.confirmed) },
        { label: 'sent, not confirmed', value: orNone(cluster.waiting) },
        { label: 'confirmed writes lost', value: lostWrites(cluster).length },
      ]}
      tryThis="In Leader crashes, find the two servers that refuse S5 and compare their logs with its log. In Network splits, count the leaders after the split and see which one can confirm a write. In Too few servers, see what happens to x=3 while only two servers run."
    >
      <div className={shared.group} role="group" aria-label="Run">
        {RUNS.map((r) => (
          <button
            key={r.id}
            type="button"
            className={shared.btn}
            aria-pressed={r === run}
            onClick={() => {
              reset()
              setRun(r)
            }}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.svg} role="img" aria-label={`Five servers and their logs. ${note}`}>
          <text x={2} y={12} fontSize={9} fill={FADE} fontFamily={MONO}>server</text>
          <text x={LOG_X} y={12} fontSize={9} fill={FADE} fontFamily={MONO}>log, oldest entry first</text>
          {SERVER_IDS.map((id, i) => (
            <Server key={id} id={id} server={cluster.servers[id]} y={rowY(i)} answer={result.answers?.[id]} />
          ))}
          {splitY && (
            <g data-split="true">
              <line x1={2} y1={splitY} x2={VB_W - 2} y2={splitY} stroke={ACCENT} strokeWidth={1.6} strokeDasharray="6 4" />
              <text x={VB_W - 4} y={splitY - 5} fontSize={9} fill={ACCENT} fontFamily={MONO} textAnchor="end">network split</text>
            </g>
          )}
        </svg>
      </div>

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: OK_BG, borderColor: OK }} />
          this server knows the entry is committed
        </span>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: AMBER_BG, borderColor: AMBER_STROKE }} />
          stored, not known to be committed
        </span>
      </div>

      <p className={shared.caption}>
        Each run fixes what happens: who crashes, where the network splits, and whose wait for a leader runs out
        first. The votes, the copies, the commits and the dropped entries are computed from Raft&apos;s rules. A
        follower learns that an entry is committed from the leader&apos;s next message, so its color changes one
        message later. Real servers send these messages many times a second and may see them lost or delayed.
      </p>
    </Figure>
  )
}
