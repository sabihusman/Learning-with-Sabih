'use client'

import { useState } from 'react'
import Figure from './Figure'
import { TOKEN_IDS, STAGES, runBlock, vectorAt, mean, spread } from './transformerBlockData'
import { INK, FADE, BLUE, AMBER, ACCENT, RULE, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './TransformerBlockViz.module.css'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')
const BLUE_RGB = rgb(BLUE)
const AMBER_RGB = rgb(AMBER)
const f2 = (x) => x.toFixed(2)
const list = (v) => v.map(f2).join(', ')

// ── Block diagram geometry (top to bottom) ────────────────────────────────────
const VB_W = 236
const NODE_W = 132
const NODE_H = 30
const NODE_X = 20
const PITCH = 48
const TOP = 10
const CX = NODE_X + NODE_W / 2
const SKIP_X = NODE_X + NODE_W + 44
const VB_H = TOP + STAGES.length * PITCH + 34
const nodeY = (i) => TOP + i * PITCH
const isAdd = (id) => id === 'add1' || id === 'add2'
// each Add step also receives the vector from before the sublayer above it
const SKIPS = [
  { key: 'skip1', from: 0, to: 2 },
  { key: 'skip2', from: 3, to: 5 },
]

function BlockDiagram({ stage, onPick }) {
  return (
    <svg role="group" viewBox={`0 0 ${VB_W} ${VB_H}`} className={styles.diagram} aria-label="The steps of one transformer block, top to bottom: input, self-attention, add, norm, feed-forward, add, norm. Two side paths carry the vector from before each sublayer round it to the following add step.">
      <defs>
        <marker id="tb-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={FADE} />
        </marker>
      </defs>

      {STAGES.map((s, i) => (
        <line key={`flow-${s.id}`} x1={CX} y1={nodeY(i) + NODE_H} x2={CX} y2={nodeY(i) + PITCH - 1} stroke={FADE} strokeWidth={1.2} markerEnd="url(#tb-arrow)" />
      ))}
      <text x={CX} y={VB_H - 6} fontSize={10.5} fill={FADE} fontFamily={MONO} textAnchor="middle">to the next block</text>

      {SKIPS.map((k) => {
        const y1 = nodeY(k.from) + NODE_H + 8
        const y2 = nodeY(k.to) + NODE_H / 2
        const live = STAGES[stage].id === STAGES[k.to].id
        return (
          <g key={k.key} data-skip={k.key} data-live={live ? 'yes' : 'no'}>
            <path d={`M ${CX} ${y1} H ${SKIP_X} V ${y2} H ${CX + 17}`} fill="none" stroke={live ? ACCENT : FADE} strokeWidth={live ? 2 : 1.2} strokeDasharray={live ? undefined : '4 3'} markerEnd="url(#tb-arrow)" />
            <text x={SKIP_X + 5} y={(y1 + y2) / 2 + 3} fontSize={10} fill={live ? ACCENT : FADE} fontFamily={MONO}>keep</text>
          </g>
        )
      })}

      {STAGES.map((s, i) => {
        const current = i === stage
        const done = i < stage
        const y = nodeY(i)
        return (
          <g
            key={s.id}
            className={styles.node}
            data-node={s.id}
            data-state={current ? 'current' : done ? 'done' : 'todo'}
            role="button"
            tabIndex={0}
            aria-label={`Step ${i + 1}, ${s.label}`}
            aria-pressed={current}
            onClick={() => onPick(i)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onPick(i)
              }
            }}
          >
            {isAdd(s.id) ? (
              <circle cx={CX} cy={y + NODE_H / 2} r={NODE_H / 2} fill={current ? '#fbecea' : done ? '#f4f2ec' : '#ffffff'} stroke={current ? ACCENT : RULE} strokeWidth={current ? 2 : 1.2} />
            ) : (
              <rect x={NODE_X} y={y} width={NODE_W} height={NODE_H} rx={6} fill={current ? '#fbecea' : done ? '#f4f2ec' : '#ffffff'} stroke={current ? ACCENT : RULE} strokeWidth={current ? 2 : 1.2} />
            )}
            <text x={CX} y={y + NODE_H / 2 + 4} fontSize={isAdd(s.id) ? 15 : 11.5} fontWeight={current ? 700 : 400} fill={INK} fontFamily={MONO} textAnchor="middle">
              {isAdd(s.id) ? '+' : s.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// One labelled row of numbers. Positive values are tinted blue, negative amber,
// stronger for larger values; `zeroed` marks values the feed-forward step set to 0.
function VectorRow({ label, vector, result, zeroed }) {
  return (
    <div className={styles.row} data-result={result ? 'yes' : 'no'}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.cells} data-wide={vector.length > 4 ? 'yes' : 'no'}>
        {vector.map((v, i) => {
          const off = zeroed && v === 0
          const tint = v >= 0 ? BLUE_RGB : AMBER_RGB
          return (
            <span key={i} className={styles.cell} data-off={off ? 'yes' : 'no'} style={off ? undefined : { background: `rgba(${tint}, ${r2(0.06 + (Math.min(Math.abs(v), 2) / 2) * 0.5)})` }}>
              {f2(v)}
            </span>
          )
        })}
      </span>
    </div>
  )
}

const DESCRIPTIONS = {
  input: (w) => `The vector for "${w}" enters the block: four numbers that stand for the word and where it sits.`,
  attention: (w) => `Attention mixes the three words' vectors, using the weight "${w}" puts on each. This is the only step that reads other words.`,
  add1: () => 'The attention output is added to the vector that came in. Nothing is replaced: the original is still in the sum.',
  norm1: () => 'The sum is rescaled: subtract its mean, then divide by its spread. The four numbers now have mean 0 and spread 1.',
  ff: () => 'The feed-forward network works on this one vector alone. It widens it to 8 values, sets the negative ones to 0, and narrows it back to 4. Every word goes through the same weights.',
  add2: () => 'The feed-forward output is added to the vector that went into the network.',
  norm2: (w) => `The sum is rescaled again. This is the block's output for "${w}": four numbers, the same size as the input, ready for the next block.`,
}

function StagePanel({ word, stageId, run }) {
  if (stageId === 'input') return <VectorRow label={`"${word}"`} vector={run.x} result />
  if (stageId === 'attention') {
    return (
      <>
        {run.attention.parts.map((p) => (
          <VectorRow key={p.id} label={`${f2(p.weight)} of "${p.id}"`} vector={p.vector} />
        ))}
        <VectorRow label="weighted sum" vector={run.attention.output} result />
      </>
    )
  }
  if (stageId === 'add1') {
    return (
      <>
        <VectorRow label="came in" vector={run.x} />
        <VectorRow label="attention output" vector={run.attention.output} />
        <VectorRow label="sum" vector={run.sum1} result />
      </>
    )
  }
  if (stageId === 'norm1' || stageId === 'norm2') {
    const before = stageId === 'norm1' ? run.sum1 : run.sum2
    const after = stageId === 'norm1' ? run.norm1 : run.output
    return (
      <>
        <VectorRow label="sum" vector={before} />
        <p className={styles.note}>mean {f2(mean(before))}, spread {f2(spread(before))}</p>
        <VectorRow label={stageId === 'norm1' ? 'rescaled' : 'block output'} vector={after} result />
      </>
    )
  }
  if (stageId === 'ff') {
    return (
      <>
        <VectorRow label="went in" vector={run.norm1} />
        <VectorRow label="8 hidden values" vector={run.ff.hidden} zeroed />
        <VectorRow label="feed-forward output" vector={run.ff.output} result />
      </>
    )
  }
  return (
    <>
      <VectorRow label="went in" vector={run.norm1} />
      <VectorRow label="feed-forward output" vector={run.ff.output} />
      <VectorRow label="sum" vector={run.sum2} result />
    </>
  )
}

export default function TransformerBlockViz() {
  const [word, setWord] = useState('it')
  const [stage, setStage] = useState(0)

  const run = runBlock(word)
  const s = STAGES[stage]
  const last = STAGES.length - 1

  const controls = [
    { label: 'Step', onClick: () => setStage((i) => Math.min(i + 1, last)), disabled: stage === last, variant: 'primary' },
    { label: 'Back', onClick: () => setStage((i) => Math.max(i - 1, 0)), disabled: stage === 0 },
    { label: 'Reset', onClick: () => setStage(0), disabled: stage === 0 },
  ]

  const readouts = [
    { label: 'word', value: word },
    { label: 'step', value: `${stage + 1} of ${STAGES.length}: ${s.label}` },
    { label: 'vector after this step', value: list(vectorAt(run, s.id)) },
    { label: 'reads other words', value: s.usesOthers ? 'yes' : 'no' },
  ]

  return (
    <Figure
      eyebrow="Transformers"
      title="One block, one word's vector"
      controls={controls}
      status={DESCRIPTIONS[s.id](word)}
      readouts={readouts}
      tryThis={'Step through the block for "it". At each step, check whether the numbers depend on any other word. Then pick "animal" or "tired" and go to Feed-forward: what is different, and what is the same?'}
    >
      <div className={shared.group} role="group" aria-label="Word">
        <span className={shared.groupLabel}>word</span>
        {TOKEN_IDS.map((id) => (
          <button key={id} type="button" className={shared.btn} aria-pressed={id === word} onClick={() => setWord(id)}>{id}</button>
        ))}
      </div>

      <div className={styles.layout}>
        <BlockDiagram stage={stage} onPick={setStage} />
        <div className={styles.panel} data-stage={s.id}>
          <p className={styles.panelTitle}>Step {stage + 1} of {STAGES.length}: {s.label}</p>
          <StagePanel word={word} stageId={s.id} run={run} />
        </div>
      </div>

      <p className={shared.caption}>
        The vectors, attention weights and feed-forward weights are set by hand; every result is computed from them.
        A real block has hundreds or thousands of dimensions, makes queries, keys and values with learned matrices,
        runs several heads, and gives each norm a learned scale and shift. The order shown, add then norm, is the
        original transformer&apos;s. Most current models apply the norm before each sublayer instead.
      </p>
    </Figure>
  )
}
