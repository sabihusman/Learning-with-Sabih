'use client'

import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import Figure from './Figure'
import { useAnimationSpeedRef } from './animationSpeed'
import { prefersReducedMotion } from './motion'
import { ACCENT, ACCENT_SOFT, ERR_BG, FADE, LINE, MONO } from './vizPalette'
import { COMPANY, KB, QUERIES, TOP_K, K_CHOICES, ranked, retrievedIds, assemblePrompt } from './ragData'
import styles from './RagViz.module.css'
import shared from './vizShared.module.css'

const STAGES = ['retrieve', 'augment', 'generate']

// the small SVG pipeline indicator: retrieve -> augment -> generate, current stage lit
function Pipeline({ stage }) {
  const nodes = [
    { key: 'retrieve', label: 'Retrieve' },
    { key: 'augment', label: 'Augment' },
    { key: 'generate', label: 'Generate' },
  ]
  return (
    <svg className={styles.pipeline} viewBox="0 0 420 44" role="img" aria-label={`RAG pipeline: retrieve, augment, generate. Current step: ${stage === 0 ? 'none' : STAGES[stage - 1]}.`}>
      {nodes.map((n, i) => {
        const x = 14 + i * 146
        const done = stage >= i + 1
        const active = stage === i + 1
        return (
          <g key={n.key}>
            {i < 2 && <line x1={x + 118} y1={22} x2={x + 146} y2={22} stroke={stage >= i + 2 ? ACCENT : LINE} strokeWidth="2" />}
            <rect x={x} y={6} width={118} height={32} rx={7} fill={done ? ERR_BG : '#ffffff'} stroke={active ? ACCENT : done ? ACCENT_SOFT : LINE} strokeWidth={active ? 2 : 1.4} />
            <text x={x + 59} y={26} fontSize={12} fontFamily={MONO} textAnchor="middle" fill={done ? ACCENT : FADE} fontWeight={active ? 700 : 400}>
              {i + 1}. {n.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function RagViz() {
  const [queryId, setQueryId] = useState(QUERIES[0].id)
  const [stage, setStage] = useState(0) // 0 none, 1 retrieve, 2 augment, 3 generate

  const [k, setK] = useState(TOP_K) // how many chunks Retrieve passes on

  const query = QUERIES.find((q) => q.id === queryId)
  const retrieved = retrievedIds(query, k)
  const prompt = assemblePrompt(query, k)
  const answerable = query.answerable !== false
  const rankedChunks = ranked(query)
  const contextRef = useRef(null)

  // Stable ref to the shared animation-speed multiplier: the flourish effect
  // reads it at fire time, so a speed change never replays the flourish.
  const speedRef = useAnimationSpeedRef()

  // anime: when the prompt is assembled (augment), slide the retrieved context in, so
  // "the chunks are inserted into the prompt" reads as a real move. Reveal is
  // state-driven; this only decorates, so it is fine if rAF is throttled. Under
  // reduced motion the block simply renders in place (its natural end state).
  useEffect(() => {
    if (stage >= 2 && contextRef.current && !prefersReducedMotion()) {
      animate(contextRef.current, { opacity: [0.2, 1], translateY: [-8, 0], duration: 420 / speedRef.current, ease: 'outQuad' })
    }
  }, [stage, queryId, k, speedRef])

  const pickQuery = (id) => {
    setQueryId(id)
    setStage(0)
  }

  const controls = [
    { label: stage === 0 ? 'Step: Retrieve' : stage === 1 ? 'Step: Augment' : stage === 2 ? 'Step: Generate' : 'Done', onClick: () => setStage((s) => Math.min(3, s + 1)), variant: 'primary', disabled: stage >= 3 },
    { label: 'Reset', onClick: () => setStage(0), disabled: stage === 0 },
  ]

  const status =
    stage === 0
      ? 'Pick a question, then step through retrieve, augment, generate'
      : stage === 1
        ? `Retrieved the ${k === 1 ? 'most similar chunk' : `${k} most similar chunks`}; the top score is ${rankedChunks[0].score.toFixed(2)}`
        : stage === 2
          ? `Assembled the prompt: ${prompt.tokens.total} tokens, ${prompt.tokens.context} of them retrieved context`
          : answerable
            ? 'Generated an answer grounded in the retrieved chunks'
            : 'The retrieved chunks do not contain the answer, and the model was told to say so'

  const readouts = [
    { label: 'knowledge base', value: `${KB.length} chunks` },
    { label: 'retrieved', value: stage >= 1 ? `top ${k}` : '—' },
    { label: 'prompt tokens', value: stage >= 2 ? prompt.tokens.total : '—' },
    { label: 'grounded', value: stage < 3 ? '—' : answerable ? 'yes' : 'no answer in context' },
  ]

  return (
    <Figure
      eyebrow="Retrieval"
      title="Retrieval-augmented generation, step by step"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="Step the first question through all three stages and read the assembled prompt: that text is everything the model receives. Change how many chunks are retrieved and watch the token count. Then try the Alexa question, and compare the top score with what the retrieved chunk actually says."
    >
      <div className={shared.group}>
        {QUERIES.map((q) => (
          <button key={q.id} type="button" onClick={() => pickQuery(q.id)} className={shared.btn} aria-pressed={q.id === queryId}>
            {q.text}
            {q.headline && <span className={styles.payoff}>not in training</span>}
          </button>
        ))}
      </div>

      <div className={shared.group} role="group" aria-label="Chunks to retrieve">
        <span className={shared.groupLabel}>chunks to retrieve</span>
        {K_CHOICES.map((n) => (
          <button key={n} type="button" className={shared.btn} aria-pressed={n === k} onClick={() => setK(n)}>
            {n}
          </button>
        ))}
      </div>

      <Pipeline stage={stage} />

      {/* STAGE 1: RETRIEVE — chunks scored by similarity, top-k highlighted */}
      <section className={styles.panel}>
        <header className={styles.panelHead}>
          <span className={styles.panelTitle}>Knowledge base</span>
          <span className={styles.panelSub}>{stage >= 1 ? 'scored by similarity to the question' : `${KB.length} document chunks about ${COMPANY}`}</span>
        </header>
        <ul className={styles.chunks}>
          {(stage >= 1 ? rankedChunks : KB.map((c) => ({ ...c, score: 0 }))).map((c) => {
            const isRetrieved = stage >= 1 && retrieved.includes(c.id)
            return (
              <li key={c.id} className={`${styles.chunk} ${isRetrieved ? styles.retrieved : ''} ${stage >= 1 && !isRetrieved ? styles.dimmed : ''}`}>
                <span className={styles.chunkText}>{c.text}</span>
                {stage >= 1 && (
                  <span className={styles.scoreWrap}>
                    <span className={styles.scoreBar}>
                      <span className={styles.scoreFill} style={{ width: `${Math.round(c.score * 100)}%`, background: isRetrieved ? 'var(--accent)' : 'var(--rule)' }} />
                    </span>
                    <span className={styles.scoreNum}>{c.score.toFixed(2)}</span>
                  </span>
                )}
                {isRetrieved && <span className={styles.retrievedBadge}>retrieved</span>}
              </li>
            )
          })}
        </ul>
      </section>

      {/* STAGE 2: AUGMENT: the assembled prompt, exactly as the model receives it */}
      {stage >= 2 && (
        <section className={`${styles.panel} ${styles.promptPanel}`} data-panel="prompt">
          <header className={styles.panelHead}>
            <span className={styles.panelTitle}>Prompt sent to the model</span>
            <span className={styles.panelSub}>
              {prompt.tokens.total} tokens: instructions {prompt.tokens.instructions}, context {prompt.tokens.context}, question {prompt.tokens.question}
            </span>
          </header>
          <div className={styles.prompt}>
            <div data-part="instructions">
              <div className={styles.promptLabel}>instructions, {prompt.tokens.instructions} tokens</div>
              <div className={styles.instructionLine}>{prompt.instructions}</div>
            </div>
            <div ref={contextRef} data-part="context">
              <div className={styles.promptLabel}>context, {prompt.tokens.context} tokens</div>
              <div className={styles.contextHead}>Context:</div>
              {prompt.chunks.map((c) => (
                <div key={c.id} className={styles.contextLine}>{c.line}</div>
              ))}
            </div>
            <div data-part="question">
              <div className={styles.promptLabel}>question, {prompt.tokens.question} tokens</div>
              <div className={styles.questionLine}>{prompt.questionText}</div>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 3: GENERATE — bare vs grounded */}
      {stage >= 3 && (
        <section className={styles.answers}>
          <div className={`${styles.answerCard} ${styles.bare}`}>
            <div className={styles.answerHead}>
              Without RAG <span className={styles.answerSub}>from memory</span>
            </div>
            <p className={styles.answerText}>{query.bare.text}</p>
            <span className={styles.bareBadge}>{query.bare.mode}</span>
          </div>
          <div className={`${styles.answerCard} ${styles.grounded}`}>
            <div className={styles.answerHead}>
              With RAG <span className={styles.answerSub}>{answerable ? 'grounded in retrieved context' : 'retrieved context does not answer it'}</span>
            </div>
            <p className={styles.answerText}>{query.rag}</p>
            <span className={styles.groundedBadge}>{answerable ? 'grounded' : 'says the context has no answer'}</span>
          </div>
        </section>
      )}

      <p className={shared.caption}>
        The similarity scores and both answers are hand-authored, not from a real embedding model or language model.
        The assembled prompt is real: it is built from the instructions, the retrieved chunks, and the question, and
        the token counts are computed from that text, counting each word, number, and punctuation mark as one token.
        Real tokenizers split differently and usually count somewhat more.
      </p>
    </Figure>
  )
}
