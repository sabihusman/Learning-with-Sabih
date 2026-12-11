'use client'

import { useState } from 'react'
import Figure from './Figure'
import { SCORINGS, rankSequences, beamPick } from './beamSearchData'
import shared from './vizShared.module.css'
import styles from './BeamSearchViz.module.css'

const fmt = (x) => x.toFixed(3)
// Rounded so the server and the browser write identical markup (see TemperatureViz).
const r1 = (x) => Math.round(x * 10) / 10

export default function LengthBiasViz() {
  const [scoring, setScoring] = useState('total')

  const ranked = rankSequences(scoring)
  const winner = ranked[0]
  const pick = beamPick(2, scoring)
  const perToken = scoring === 'perToken'

  const readouts = [
    { label: 'ranked by', value: perToken ? 'average per token' : 'total' },
    { label: 'top sequence', value: winner.text },
    { label: 'its length', value: `${winner.length} tokens` },
    { label: 'a beam of 2 returns', value: pick.text },
  ]

  const status = perToken
    ? `Ranked by average log-probability per token, the ${winner.length}-token sequence "${winner.text}" comes first: each of its tokens is likely, and length no longer counts against it.`
    : `Ranked by total log-probability, the ${winner.length}-token sequence "${winner.text}" comes first. Every extra token can only lower a total, so short sequences start with an advantage.`

  return (
    <Figure
      eyebrow="Decoding"
      title="Short sequences score higher, until you divide by length"
      status={status}
      readouts={readouts}
      tryThis="Read the ranking by total log-probability and note the lengths of the top two sequences. Then switch to per token and watch which sequence moves to the top, and where the two-token sequences go."
    >
      <div className={shared.group} role="group" aria-label="How the sequences are ranked">
        {SCORINGS.map((s) => (
          <button key={s.id} type="button" className={shared.btn} aria-pressed={s.id === scoring} onClick={() => setScoring(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className={styles.lenTable} role="table" aria-label="Every complete sequence in the tree, best first">
        <div className={`${styles.lenRow} ${styles.lenHead}`} role="row">
          <span role="columnheader">sequence</span>
          <span role="columnheader">tokens</span>
          <span role="columnheader">total</span>
          <span role="columnheader">per token</span>
          <span role="columnheader">{perToken ? 'average chance per token' : 'chance of the whole sequence'}</span>
        </div>
        {ranked.map((seq, i) => {
          const share = Math.exp(perToken ? seq.perToken : seq.logProb)
          return (
            <div key={seq.text} className={`${styles.lenRow} ${i === 0 ? styles.lenWinner : ''}`} role="row" data-rank={i + 1} data-seq={seq.text}>
              <span role="cell" className={styles.lenSeq}>{seq.text}</span>
              <span role="cell">{seq.length}</span>
              <span role="cell" className={perToken ? styles.lenDim : ''}>{fmt(seq.logProb)}</span>
              <span role="cell" className={perToken ? '' : styles.lenDim}>{fmt(seq.perToken)}</span>
              <span role="cell" className={styles.lenBarCell}>
                <span className={styles.lenBar}>
                  <span className={styles.lenFill} style={{ width: `${r1(share * 100)}%` }} />
                </span>
                <span className={styles.lenPct}>{r1(share * 100).toFixed(1)}%</span>
              </span>
            </div>
          )
        })}
      </div>

      <p className={shared.caption}>
        These are all seven complete sequences in a small hand-built tree, where a period ends a sequence; the scores
        are computed from the tree. The total is the sum of each token&apos;s log-probability, and per token divides
        that sum by the number of tokens. The beam readout runs a real beam search of width 2 on the same tree and
        picks among its survivors by the chosen score. Production systems use variations on this division.
      </p>
    </Figure>
  )
}
