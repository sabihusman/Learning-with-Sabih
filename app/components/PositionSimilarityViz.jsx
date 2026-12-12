'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { MATRIX_SIZE, DIM_CHOICES, distanceProfile, nearerButLessSimilar, firstRise } from './positionalEncodingData'
import { INK, FADE, BLUE, AMBER, RULE, MONO } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './PositionalEncodingViz.module.css'

const N = MATRIX_SIZE
const INDEX = Array.from({ length: N }, (_, i) => i)

// Matrix geometry
const CELL = 18
const M_LEFT = 30
const M_TOP = 22
const M_W = M_LEFT + N * CELL + 8
const M_H = M_TOP + N * CELL + 8

// Distance chart geometry
const C_W = M_W
const C_H = 150
const C_LEFT = 30
const C_BOTTOM = 26
const C_TOP = 12
const BAR_W = (C_W - C_LEFT - 8) / N
const barY = (v) => r2(C_TOP + (1 - v) * (C_H - C_TOP - C_BOTTOM))

// One fixed scale for all three sizes, so they can be compared: 0.25 or less is the
// faintest cell, 1 the darkest.
const shade = (v) => r2(0.06 + Math.max(0, Math.min(1, (v - 0.25) / 0.75)) * 0.92)

export default function PositionSimilarityViz() {
  const [dModel, setDModel] = useState(DIM_CHOICES[0])
  const [distance, setDistance] = useState(3)

  const profile = useMemo(() => distanceProfile(N, dModel), [dModel])
  const rise = useMemo(() => firstRise(dModel), [dModel])
  const value = profile[distance]
  const lower = nearerButLessSimilar(distance, profile)

  const status =
    lower.length > 0
      ? `With ${dModel} dimensions, positions ${distance} apart have similarity ${value.toFixed(2)}. That is higher than at ${lower.length === 1 ? 'the nearer distance' : 'the nearer distances'} ${lower.join(', ')}.`
      : `With ${dModel} dimensions, positions ${distance} apart have similarity ${value.toFixed(2)}. No nearer distance is less similar.`

  const readouts = [
    { label: 'dimensions', value: dModel },
    { label: 'distance apart', value: distance },
    { label: 'similarity', value: value.toFixed(2) },
    { label: 'nearer but less similar', value: lower.length ? lower.join(', ') : 'none' },
    { label: 'similarity first rises at distance', value: rise ?? 'never (up to 400)' },
  ]

  return (
    <Figure
      eyebrow="Transformers"
      title="Every position against every other"
      status={status}
      readouts={readouts}
      tryThis="With 12 dimensions, slide the distance from 1 up to 8 and watch the similarity. Does it only ever fall? Then switch to 64 and to 512 dimensions and slide again. Click any cell to jump to that pair's distance."
    >
      <div className={shared.group} role="group" aria-label="Number of dimensions">
        <span className={shared.groupLabel}>dimensions</span>
        {DIM_CHOICES.map((d) => (
          <button key={d} type="button" className={shared.btn} aria-pressed={d === dModel} onClick={() => setDModel(d)}>{d}</button>
        ))}
      </div>
      <div className={shared.group}>
        <label htmlFor="ps-distance" className={shared.groupLabel}>distance apart</label>
        <input id="ps-distance" className={shared.slider} type="range" min={0} max={N - 1} step={1} value={distance} onChange={(e) => setDistance(Number(e.target.value))} />
        <span className={styles.sliderValue}>{distance}</span>
      </div>

      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${M_W} ${M_H}`} style={{ width: '100%', maxWidth: 480, minWidth: 300, height: 'auto', display: 'block', margin: '0 auto' }} aria-label={`A ${N} by ${N} grid. Each cell is shaded by how similar the encodings of its row position and its column position are. Cells the same distance from the diagonal share a shade. ${status}`}>
          {INDEX.filter((i) => i % 4 === 0).map((i) => (
            <g key={i}>
              <text x={M_LEFT + i * CELL + CELL / 2} y={M_TOP - 7} fontSize={12} fill={FADE} fontFamily={MONO} textAnchor="middle">{i}</text>
              <text x={M_LEFT - 7} y={M_TOP + i * CELL + CELL / 2 + 4} fontSize={12} fill={FADE} fontFamily={MONO} textAnchor="end">{i}</text>
            </g>
          ))}
          {INDEX.map((row) =>
            INDEX.map((col) => {
              const k = Math.abs(row - col)
              const on = k === distance
              return (
                <rect
                  key={`${row}-${col}`}
                  data-cell={`${row}-${col}`}
                  data-on={on ? 'yes' : undefined}
                  x={M_LEFT + col * CELL}
                  y={M_TOP + row * CELL}
                  width={CELL - 1}
                  height={CELL - 1}
                  fill={BLUE}
                  fillOpacity={shade(profile[k])}
                  stroke={on ? INK : 'none'}
                  strokeWidth={on ? 1.4 : 0}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setDistance(k)}
                />
              )
            }),
          )}
        </svg>
      </div>

      <p className={styles.sectionLabel}>Similarity by distance apart</p>

      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${C_W} ${C_H}`} style={{ width: '100%', maxWidth: 480, minWidth: 300, height: 'auto', display: 'block', margin: '0 auto' }} aria-label={`Bars showing similarity at each distance from 0 to ${N - 1}. Amber bars are distances where similarity is higher than at the distance before.`}>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={C_LEFT} y1={barY(t)} x2={C_W - 8} y2={barY(t)} stroke={RULE} strokeWidth={1} />
              <text x={C_LEFT - 6} y={barY(t) + 3.5} fontSize={12} fill={FADE} fontFamily={MONO} textAnchor="end">{t}</text>
            </g>
          ))}
          {profile.map((v, k) => {
            const rises = k > 0 && v > profile[k - 1] + 1e-9
            const on = k === distance
            return (
              <g key={k} data-bar={k} data-rises={rises ? 'yes' : 'no'}>
                <rect
                  x={r2(C_LEFT + k * BAR_W + 1.5)}
                  y={barY(Math.max(v, 0))}
                  width={r2(BAR_W - 3)}
                  height={r2(Math.max(barY(0) - barY(Math.max(v, 0)), 0))}
                  fill={rises ? AMBER : BLUE}
                  fillOpacity={on ? 1 : 0.55}
                  stroke={on ? INK : 'none'}
                  strokeWidth={on ? 1.4 : 0}
                />
                {k % 4 === 0 && (
                  <text x={r2(C_LEFT + k * BAR_W + BAR_W / 2)} y={C_H - 10} fontSize={12} fill={FADE} fontFamily={MONO} textAnchor="middle">{k}</text>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      <div className={shared.legend}>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: BLUE, borderColor: BLUE }} />similarity fell or stayed level</span>
        <span className={shared.legendItem}><span className={shared.swatch} style={{ background: AMBER, borderColor: AMBER }} />similarity rose from the distance before</span>
      </div>

      <p className={shared.caption}>
        Similarity is the cosine between two positions&apos; encodings, computed from the same formula as the figure
        above, for positions 0 to {N - 1}. The shading uses one fixed scale for all three sizes: 0.25 or less is the
        faintest, 1 the darkest. The original transformer used 512 dimensions.
      </p>
    </Figure>
  )
}
