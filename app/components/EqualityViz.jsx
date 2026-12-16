'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { BUCKETS, SCRIPT, VERSIONS, equal, hashOf, homeBucket, run, size } from './equalityData'
import { ACCENT, BLUE, BLUE_BG, FADE, INK, MONO, RULE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './EqualityViz.module.css'

const COLS = 8
const CELL_W = 42
const CELL_H = 44
const PAD = 8
const W = PAD * 2 + COLS * CELL_W
const H = PAD * 2 + 2 * CELL_H + 18

const describe = (o) => (o ? `${o.name}(${o.x}, ${o.y})` : '')

export default function EqualityViz() {
  const [version, setVersion] = useState('none')
  const [t, setT] = useState(0)
  const frames = useMemo(() => run(version), [version])
  const s = frames[t]
  const last = s.last
  const a = s.objects.a
  const b = s.objects.b

  let status
  if (!last) status = 'An empty HashSet<Point> with 16 buckets. Step to run the first line.'
  else if (last.result === undefined) status = `${last.line.code} ${last.line.op === 'set' ? 'The object changes; the set does not move it.' : 'A new object on the heap; the set has not seen it.'}`
  else {
    const verb = last.line.op === 'add' ? (last.result ? 'added' : 'not added: an equal element is already there') : last.result ? 'true' : 'false'
    status = `${last.line.code} hashCode ${last.hash} puts it in bucket ${last.bucket}; ${last.match ? `equals matches ${last.match} there` : 'nothing there is equal'}, so ${verb}.`
  }

  const controls = [
    { label: 'Step', onClick: () => setT((v) => Math.min(SCRIPT.length, v + 1)), variant: 'primary', disabled: t >= SCRIPT.length },
    { label: 'Run all', onClick: () => setT(SCRIPT.length), disabled: t >= SCRIPT.length },
    { label: 'Reset', onClick: () => setT(0), disabled: t === 0 },
  ]

  const readouts = [
    { label: 'set.size()', value: String(size(s)) },
    { label: 'last result', value: last && last.result !== undefined ? String(last.result) : 'none' },
    { label: 'a.equals(b)', value: a && b ? String(equal(version, a, b)) : 'not yet' },
    { label: 'same hashCode', value: a && b ? String(hashOf(version, a) === hashOf(version, b)) : 'not yet' },
  ]

  // a stored object is lost if its current hash points at a different bucket
  const lost = (name, bucket) => homeBucket(s, version, name) !== bucket

  return (
    <Figure
      eyebrow="Equality"
      title="Two equal points, one HashSet"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Run all three versions of Point. With no overrides, the set keeps both equal points. With equals only, a.equals(b) is true and the set still keeps both. With both overridden, the set refuses the duplicate, but changing a.x afterwards loses a inside its own set."
    >
      <div className={shared.group} role="group" aria-label="Which methods Point overrides">
        <span className={shared.groupLabel}>Point overrides</span>
        {VERSIONS.map((v) => (
          <button key={v.id} type="button" className={shared.btn} aria-pressed={version === v.id} onClick={() => setVersion(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      <div className={styles.layout}>
        <ol className={styles.code} aria-label="The code being run">
          {SCRIPT.map((line, i) => (
            <li key={line.code} data-state={i < t ? 'done' : i === t ? 'next' : 'later'} className={i === t - 1 ? styles.current : i < t ? styles.done : styles.later}>
              {line.code}
            </li>
          ))}
        </ol>
        <div className={shared.scroll}>
          <svg role="img" viewBox={`0 0 ${W} ${H}`} className={styles.buckets} aria-label={`HashSet buckets. ${status}`}>
            {Array.from({ length: BUCKETS }, (_, i) => {
              const x = PAD + (i % COLS) * CELL_W
              const y = PAD + Math.floor(i / COLS) * (CELL_H + 18)
              const hot = last && last.bucket === i
              const names = s.buckets[i]
              return (
                <g key={i} data-testid="bucket" data-bucket={i} data-items={names.join(',')}>
                  <rect x={x + 1} y={y + 12} width={CELL_W - 2} height={CELL_H - 12} rx={3} fill={hot ? BLUE_BG : '#ffffff'} stroke={hot ? BLUE : RULE} strokeWidth={hot ? 2 : 1} />
                  <text x={x + CELL_W / 2} y={y + 9} textAnchor="middle" fontFamily={MONO} fontSize={10} fill={FADE}>
                    {i}
                  </text>
                  {names.map((n, k) => (
                    <text key={n} x={x + CELL_W / 2} y={y + 27 + k * 13} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={lost(n, i) ? ACCENT : INK} data-lost={lost(n, i)}>
                      {n}
                    </text>
                  ))}
                </g>
              )
            })}
          </svg>
        </div>
      </div>
      <p className={styles.objects}>
        <span className={shared.groupLabel}>objects</span> {['a', 'b'].map((n) => (s.objects[n] ? describe(s.objects[n]) : null)).filter(Boolean).join('   ') || 'none yet'}
        {last && last.line.op === 'set' && (
          <span style={{ color: ACCENT }}> a now hashes to bucket {homeBucket(s, version, 'a')}</span>
        )}
      </p>
      <p className={shared.caption}>
        A HashSet keeps its elements in 16 buckets. hashCode picks the bucket, and equals is compared only with what is
        already in that bucket. With the methods not overridden, hashCode is the object&apos;s identity hash; the ones used
        here are made up, since real ones change from run to run. With both overridden, hashCode is Objects.hash(x, y).
        Red marks an element sitting in a bucket its current hashCode no longer points to.
      </p>
    </Figure>
  )
}
