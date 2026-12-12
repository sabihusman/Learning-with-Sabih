'use client'

import { useState } from 'react'
import Figure from './Figure'
import VectorPlot from './VectorPlot'
import { WORDS2D, WORD_IDS, MEASURES, ANALOGIES, nearestTo, analogy } from './embeddingMathData'
import { ACCENT, BLUE, OK, FADE } from './vizPalette'
import shared from './vizShared.module.css'

const f2 = (x) => x.toFixed(2)
const f3 = (x) => x.toFixed(3)
// monarch sits near the right edge, so its label goes on the left of its point
const point = (id, extra = {}) => ({ id, label: id, x: WORDS2D[id][0], y: WORDS2D[id][1], color: BLUE, labelLeft: id === 'monarch', ...extra })

export default function VectorArithmeticViz() {
  const [mode, setMode] = useState('nearest') // 'nearest' | 'arithmetic'
  const [word, setWord] = useState('king')
  const [measure, setMeasure] = useState('distance')
  const [analogyId, setAnalogyId] = useState(ANALOGIES[0].id)

  let points
  let arrows
  let status
  let readouts
  if (mode === 'nearest') {
    const ranked = nearestTo(WORDS2D[word], measure, [word])
    const top = ranked[0]
    points = WORD_IDS.map((id) => point(id, id === word ? { color: ACCENT, big: true, role: 'selected' } : id === top.id ? { color: OK, big: true, role: 'nearest' } : {}))
    // arrows from the origin show direction, which is what cosine compares
    arrows = [word, top.id].map((id) => ({ key: `dir-${id}`, from: [0, 0], to: WORDS2D[id], color: id === word ? ACCENT : OK, dashed: true, opacity: 0.7 }))
    status =
      measure === 'cosine'
        ? `By cosine, the word nearest to ${word} is ${top.id}: their directions almost match (cosine ${f3(top.cosine)}), though they are ${f2(top.distance)} apart.`
        : `By straight-line distance, the word nearest to ${word} is ${top.id}, ${f2(top.distance)} away.`
    readouts = [
      { label: 'word', value: word },
      { label: 'measured by', value: measure === 'cosine' ? 'cosine' : 'distance' },
      { label: 'nearest', value: top.id },
      { label: 'top three', value: ranked.slice(0, 3).map((r) => r.id).join(', ') },
    ]
  } else {
    const spec = ANALOGIES.find((a) => a.id === analogyId)
    const r = analogy(spec)
    points = [
      ...WORD_IDS.map((id) =>
        point(id, id === r.nearest.id ? { color: OK, big: true, role: 'nearest' } : [r.a, r.b, r.c].includes(id) ? { color: ACCENT, role: 'input' } : { dim: true }),
      ),
      { id: 'result', label: 'result', x: r.result[0], y: r.result[1], color: ACCENT, hollow: true, big: true, role: 'result', labelBelow: true, labelLeft: true },
    ]
    arrows = [
      { key: 'offset', from: WORDS2D[r.b], to: WORDS2D[r.c], color: FADE, label: `${r.b} to ${r.c}` },
      { key: 'applied', from: WORDS2D[r.a], to: r.result, color: ACCENT, label: 'same step' },
    ]
    status = `${r.a} - ${r.b} + ${r.c} = (${f2(r.result[0])}, ${f2(r.result[1])}). The nearest other word is ${r.nearest.id}, ${f2(r.nearest.distance)} away; next is ${r.runnerUp.id} at ${f2(r.runnerUp.distance)}.`
    readouts = [
      { label: 'sum', value: `${r.a} - ${r.b} + ${r.c}` },
      { label: 'lands at', value: `(${f2(r.result[0])}, ${f2(r.result[1])})` },
      { label: 'nearest word', value: r.nearest.id },
      { label: 'distance to it', value: f2(r.nearest.distance) },
    ]
  }

  return (
    <Figure
      eyebrow="Representation"
      title="Directions, not just distances"
      status={status}
      readouts={readouts}
      tryThis="In Nearest word, keep king selected and switch between distance and cosine: which word wins each time, and why? Then open Vector arithmetic and try the three sums. Compare the grey arrow with the red one."
    >
      <div className={shared.group} role="group" aria-label="What to show">
        <button type="button" className={shared.btn} aria-pressed={mode === 'nearest'} onClick={() => setMode('nearest')}>Nearest word</button>
        <button type="button" className={shared.btn} aria-pressed={mode === 'arithmetic'} onClick={() => setMode('arithmetic')}>Vector arithmetic</button>
      </div>

      {mode === 'nearest' ? (
        <>
          <div className={shared.group} role="group" aria-label="Word">
            <span className={shared.groupLabel}>word</span>
            {WORD_IDS.map((id) => (
              <button key={id} type="button" className={shared.btn} aria-pressed={id === word} onClick={() => setWord(id)}>{id}</button>
            ))}
          </div>
          <div className={shared.group} role="group" aria-label="Measure">
            <span className={shared.groupLabel}>nearest by</span>
            {MEASURES.map((m) => (
              <button key={m.id} type="button" className={shared.btn} aria-pressed={m.id === measure} onClick={() => setMeasure(m.id)}>{m.label}</button>
            ))}
          </div>
        </>
      ) : (
        <div className={shared.group} role="group" aria-label="Sum">
          {ANALOGIES.map((a) => (
            <button key={a.id} type="button" className={shared.btn} aria-pressed={a.id === analogyId} onClick={() => setAnalogyId(a.id)}>
              {a.a} - {a.b} + {a.c}
            </button>
          ))}
        </div>
      )}

      <div className={shared.scroll}>
        <VectorPlot xMax={8.6} yMax={3.6} points={points} arrows={arrows} markerId="va-arrow" ariaLabel={`Nine words as points in two dimensions. ${status}`} />
      </div>

      <p className={shared.caption}>
        Nine words placed by hand in two dimensions; every distance, cosine, and sum is computed from those positions.
        In the arithmetic, the three words in the sum are left out when the nearest word is looked up, which is how
        such analogies are normally scored. Real embeddings have hundreds of dimensions, and analogies hold only
        roughly and only for some relationships.
      </p>
    </Figure>
  )
}
