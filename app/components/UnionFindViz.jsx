'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { ACCENT, AMBER, AMBER_BG, BLUE, CARD, FADE, INK, LINE, MONO, PANEL } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './UnionFindViz.module.css'
import { N, UNIONS, components, layout, tallest, trace } from './unionFindData'

const SLOT = 28
const LEVEL = 44
const R = 11
const VIEW_W = N * SLOT + 8
const TOP = 22
const VIEW_H = TOP + 5 * LEVEL + R + 10

const list = (xs) => xs.join(', ')

export default function UnionFindViz() {
  const [bySize, setBySize] = useState(false)
  const [compress, setCompress] = useState(false)
  const [step, setStep] = useState(0)
  const frames = useMemo(() => trace({ bySize, compress }), [bySize, compress])
  const total = frames.length - 1
  const f = frames[step]
  const done = step >= total
  const last = f.last

  const toggle = (setter) => {
    setter((v) => !v)
    setStep(0)
  }

  const { pos, width } = layout(f.parent)
  const offset = (VIEW_W - width * SLOT) / 2 + SLOT / 2
  const px = (i) => offset + pos[i].x * SLOT
  const py = (i) => TOP + pos[i].y * LEVEL

  const onPath = new Set(last ? [...last.pathA, ...last.pathB] : [])
  const repointed = new Set(last ? last.repointed : [])

  let status
  if (!last) {
    status = `Twelve items, each its own root. Step applies the next union from the list: ${UNIONS.map(([a, b]) => `(${a}, ${b})`).join(' ')}.`
  } else {
    const { a, b, hopsA, hopsB, linked } = last
    const finds = `find(${a}) took ${hopsA} ${hopsA === 1 ? 'hop' : 'hops'} and find(${b}) took ${hopsB}.`
    const link = linked ? ` Root ${linked[0]} now points at root ${linked[1]}.` : ` ${a} and ${b} were already connected.`
    const comp = last.repointed.length ? ` Path compression re-pointed ${list(last.repointed)} straight at the root.` : ''
    status = `union(${a}, ${b}): ${finds}${link}${comp}`
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(total, s + 1)), variant: 'primary', disabled: done },
    { label: 'Reset', onClick: () => setStep(0), disabled: step === 0 },
  ]

  const tall = tallest(f.parent)
  const readouts = [
    { label: 'unions applied', value: `${step} / ${total}` },
    { label: 'tallest tree', value: `${tall} ${tall === 1 ? 'hop' : 'hops'}` },
    { label: 'components', value: String(components(f.parent)) },
    { label: 'hops in last union', value: last ? String(last.hops) : '0' },
  ]

  return (
    <Figure
      eyebrow="Disjoint sets"
      title="Union twelve items, with and without the two fixes"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through all ten unions with both fixes off and watch the first four build a chain. Then reset, switch on union by size, and run it again: the same unions, a much flatter forest. Last, try path compression alone and watch the ninth union flatten the chain it walks."
    >
      <div className={shared.group} role="group" aria-label="Optimisations">
        <span className={shared.groupLabel}>fixes</span>
        <button type="button" className={shared.btn} aria-pressed={bySize} onClick={() => toggle(setBySize)}>
          union by size
        </button>
        <button type="button" className={shared.btn} aria-pressed={compress} onClick={() => toggle(setCompress)}>
          path compression
        </button>
      </div>
      <svg role="img" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className={styles.forest} aria-label={`A forest of ${components(f.parent)} trees. ${status}`}>
        {f.parent.map((p, i) => {
          if (p === i) return null
          const isNew = last?.linked && last.linked[0] === i
          const line = `M ${r2(px(i))} ${r2(py(i) - R)} L ${r2(px(p))} ${r2(py(p) + R + 2)}`
          return (
            <path
              key={`e${i}`}
              data-testid="pointer"
              className={styles.pointer}
              d={line}
              style={{ d: `path("${line}")` }}
              stroke={isNew ? ACCENT : FADE}
              strokeWidth={isNew ? 2.2 : 1.4}
              fill="none"
            />
          )
        })}
        {f.parent.map((p, i) => {
          const isRoot = p === i
          const fill = repointed.has(i) ? AMBER_BG : isRoot ? PANEL : CARD
          const stroke = repointed.has(i) ? AMBER : onPath.has(i) ? BLUE : isRoot ? INK : LINE
          return (
            <g
              key={`n${i}`}
              data-testid="item"
              data-item={i}
              data-parent={p}
              className={styles.node}
              style={{ transform: `translate(${r2(px(i))}px, ${r2(py(i))}px)` }}
            >
              <circle r={R} fill={fill} stroke={stroke} strokeWidth={onPath.has(i) || repointed.has(i) ? 2.2 : 1.4} />
              <text y={4} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={INK}>
                {i}
              </text>
            </g>
          )
        })}
      </svg>
      <p className={shared.caption}>
        Each circle is an item and each line is its parent pointer, drawn up to its parent; a root is at the top of its
        tree. Blue outlines mark the items the last union&rsquo;s two finds walked through, amber marks items that path
        compression re-pointed, and the red line is the pointer the union added. With union by size, the smaller tree&rsquo;s
        root points at the larger tree&rsquo;s root; on a tie, and in plain union, the first item&rsquo;s root points at the second&rsquo;s.
      </p>
    </Figure>
  )
}
