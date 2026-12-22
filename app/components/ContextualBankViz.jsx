'use client'

import { useState } from 'react'
import Figure from './Figure'
import VectorPlot from './VectorPlot'
import { CONTEXT_WORDS, SENTENCES, bankVector } from './embeddingMathData'
import { ACCENT, BLUE, OK } from './vizPalette'
import shared from './vizShared.module.css'

const KINDS = [
  { id: 'static', label: 'One vector per word (static)' },
  { id: 'contextual', label: 'One vector per use (contextual)' },
]
const GROUP_COLOR = { finance: BLUE, river: OK }
const f2 = (x) => x.toFixed(2)

export default function ContextualBankViz() {
  const [kind, setKind] = useState('static')
  const [sentenceId, setSentenceId] = useState(SENTENCES[0].id)

  const sentence = SENTENCES.find((s) => s.id === sentenceId)
  const bank = bankVector(sentence, kind)

  const points = [
    ...Object.entries(CONTEXT_WORDS).map(([id, w]) => ({ id, label: id, x: w.v[0], y: w.v[1], color: GROUP_COLOR[w.group], big: bank.context.includes(id), role: bank.context.includes(id) ? 'context' : 'plain' })),
    { id: 'bank', label: 'bank', x: bank.vector[0], y: bank.vector[1], color: ACCENT, big: true, role: 'bank' },
  ]
  const arrows = kind === 'contextual' ? bank.context.map((id) => ({ key: `pull-${id}`, from: bank.vector, to: CONTEXT_WORDS[id].v, color: ACCENT, dashed: true, opacity: 0.55 })) : []

  const status =
    kind === 'static'
      ? `Static: "bank" has one vector whatever the sentence, ${f2(bank.toFinance)} from the money words and ${f2(bank.toRiver)} from the river words. It cannot tell the two meanings apart.`
      : `Contextual: mixed with ${bank.context.join(' and ')}, "bank" moves to ${f2(bank.toFinance)} from the money words and ${f2(bank.toRiver)} from the river words.`

  const readouts = [
    { label: 'context words found', value: bank.context.join(', ') },
    { label: 'to money words', value: f2(bank.toFinance) },
    { label: 'to river words', value: f2(bank.toRiver) },
    { label: 'closer to', value: bank.closer === 'neither' ? 'neither' : `${bank.closer === 'finance' ? 'money' : 'river'} words` },
  ]

  return (
    <Figure
      eyebrow="Representation"
      title="One word, two meanings"
      status={status}
      readouts={readouts}
      tryThis="With one vector per word, click through the four sentences and watch where bank sits. Then switch to one vector per use and click through them again."
    >
      <div className={shared.group} role="group" aria-label="Kind of embedding">
        {KINDS.map((k) => (
          <button key={k.id} type="button" className={shared.btn} aria-pressed={k.id === kind} onClick={() => setKind(k.id)}>{k.label}</button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Sentence">
        {SENTENCES.map((s) => (
          <button key={s.id} type="button" className={shared.btn} aria-pressed={s.id === sentenceId} onClick={() => setSentenceId(s.id)}>{s.text}</button>
        ))}
      </div>

      <div className={shared.scroll}>
        <VectorPlot xMax={6.4} yMax={5.8} points={points} arrows={arrows} markerId="cb-arrow" ariaLabel={`Money words, river words, and the word bank as points. ${status}`} />
      </div>

      <div className={shared.legend}>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: BLUE, borderColor: BLUE }} />money words</span>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: OK, borderColor: OK }} />river words</span>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: ACCENT, borderColor: ACCENT }} />bank</span>
      </div>

      <p className={shared.caption}>
        The positions are hand-placed and the contextual rule is a toy: half of the word&apos;s own vector plus half
        the average of the other plotted words that appear in the sentence. A real model mixes in the
        other words it can see (in a left-to-right model, only the earlier ones), with weights it has learned, over many layers; the Attention topic shows that mixing.
      </p>
    </Figure>
  )
}
