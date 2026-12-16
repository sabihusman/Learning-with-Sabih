'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { AMBER, AMBER_BG, ACCENT, CARD, ERR_BG, FADE, INK, LINE, MONO, OK, OK_BG, PANEL } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './TopologicalSortViz.module.css'
import { BOX, COURSES, CYCLE_EDGE, VIEWBOX, course, edgesFor, kahnTrace, label } from './topoSortData'

const names = (ids) => (ids.length ? ids.map(label).join(', ') : 'none')

// Straight arrow from the bottom of one box to the top of the next row down.
function arrowPath(from, to) {
  const a = course(from)
  const b = course(to)
  return `M ${r2(a.x)} ${r2(a.y + BOX.h / 2)} L ${r2(b.x)} ${r2(b.y - BOX.h / 2 - 4)}`
}

// The cycle edge runs upward from Capstone to Data Structures, so it bows out to the
// right between the Databases and Algorithms boxes instead of crossing Databases.
function cyclePath() {
  const [from, to] = CYCLE_EDGE
  const a = course(from)
  const b = course(to)
  const x0 = a.x + BOX.w / 2
  const x1 = b.x + BOX.w / 2 + 4
  const bow = 20
  return `M ${r2(x0)} ${r2(a.y)} C ${r2(x0 + bow)} ${r2(a.y)}, ${r2(x1 + bow)} ${r2(b.y)}, ${r2(x1)} ${r2(b.y)}`
}

export default function TopologicalSortViz() {
  const [withCycle, setWithCycle] = useState(false)
  const [step, setStep] = useState(0)
  const frames = useMemo(() => kahnTrace(edgesFor(withCycle)), [withCycle])
  const total = frames.length - 1
  const f = frames[step]
  const done = step >= total
  const left = COURSES.map((c) => c.id).filter((id) => !f.order.includes(id))
  const stuck = done && left.length > 0

  const reset = () => setStep(0)
  const toggleCycle = () => {
    setWithCycle((w) => !w)
    setStep(0)
  }

  const state = (id) => {
    if (f.taken === id) return 'taken'
    if (f.order.includes(id)) return 'done'
    if (f.ready.includes(id)) return 'ready'
    return stuck ? 'stuck' : 'waiting'
  }
  const FILL = { taken: OK, done: OK_BG, ready: AMBER_BG, waiting: PANEL, stuck: ERR_BG }
  const STROKE = { taken: OK, done: OK, ready: AMBER, waiting: FADE, stuck: ACCENT }

  let status
  if (step === 0) {
    status = `Every course with no unmet prerequisites starts in the ready queue: ${names(f.ready)}. Step to take the first one.`
  } else if (stuck) {
    status = `Stopped: the ready queue is empty, but ${left.length} courses are left, each still waiting on a prerequisite. The prerequisites contain a cycle, so no valid order exists.`
  } else if (done) {
    status = `Done: all ${f.order.length} courses are in order, and every prerequisite comes before the course that needs it.`
  } else {
    const freed = f.freed.length ? ` That was the last prerequisite of ${names(f.freed)}, which joins the queue.` : ''
    status = `Took ${label(f.taken)} and crossed off its outgoing edges.${freed}`
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(total, s + 1)), variant: 'primary', disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'ready', value: names(f.ready) },
    { label: 'order so far', value: names(f.order) },
    { label: 'left', value: String(left.length) },
  ]

  const edges = edgesFor(withCycle)
  const takenSet = new Set(f.order)

  return (
    <Figure
      eyebrow="Graphs"
      title="Order eight courses by their prerequisites"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through the whole run and check that every arrow points from an earlier course to a later one. Then switch on the mistaken prerequisite and run it again: watch which courses never reach the ready queue."
    >
      <div className={shared.group} role="group" aria-label="Prerequisites">
        <span className={shared.groupLabel}>mistake</span>
        <button type="button" className={shared.btn} aria-pressed={withCycle} onClick={toggleCycle}>
          Capstone before Data Structures
        </button>
      </div>
      <div className={shared.scroll}>
      <svg
        role="img"
        viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
        className={styles.graph}
        aria-label={`Eight courses joined by ${edges.length} prerequisite arrows. Order so far: ${names(f.order)}.`}
      >
        <defs>
          <marker id="topo-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={FADE} />
          </marker>
          <marker id="topo-arrow-faint" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={LINE} />
          </marker>
          <marker id="topo-arrow-accent" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={ACCENT} />
          </marker>
        </defs>
        {edges.map(([a, b]) => {
          const isCycle = a === CYCLE_EDGE[0] && b === CYCLE_EDGE[1]
          const crossed = takenSet.has(a)
          if (isCycle) {
            return (
              <path
                key={`${a}-${b}`}
                data-testid="cycle-edge"
                d={cyclePath()}
                fill="none"
                stroke={ACCENT}
                strokeWidth={1.8}
                strokeDasharray="4 3"
                markerEnd="url(#topo-arrow-accent)"
              />
            )
          }
          return (
            <path
              key={`${a}-${b}`}
              data-testid="edge"
              data-crossed={crossed ? 'true' : 'false'}
              d={arrowPath(a, b)}
              stroke={crossed ? LINE : FADE}
              strokeWidth={1.5}
              strokeDasharray={crossed ? '3 3' : undefined}
              markerEnd={crossed ? 'url(#topo-arrow-faint)' : 'url(#topo-arrow)'}
            />
          )
        })}
        {COURSES.map((c) => {
          const st = state(c.id)
          const pos = f.order.indexOf(c.id)
          return (
            <g key={c.id} data-testid="course" data-course={c.id} data-state={st}>
              <rect
                x={r2(c.x - BOX.w / 2)}
                y={r2(c.y - BOX.h / 2)}
                width={r2(BOX.w)}
                height={r2(BOX.h)}
                rx={5}
                fill={FILL[st]}
                stroke={STROKE[st]}
                strokeWidth={st === 'waiting' ? 1.2 : 2}
              />
              <text x={r2(c.x)} y={r2(c.y - 2)} textAnchor="middle" className={styles.courseLabel} fill={st === 'taken' ? CARD : INK}>
                {c.label}
              </text>
              {pos >= 0 ? (
                <text x={r2(c.x)} y={r2(c.y + 12)} textAnchor="middle" className={styles.tag} fill={st === 'taken' ? CARD : OK} fontFamily={MONO}>
                  {`#${pos + 1}`}
                </text>
              ) : (
                <text x={r2(c.x)} y={r2(c.y + 12)} textAnchor="middle" className={styles.tag} fill={FADE} fontFamily={MONO}>
                  {`waits on ${f.indeg[c.id]}`}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      </div>
      <p className={shared.caption}>
        An arrow from one course to another means take the first before the second. Each course not yet taken shows how
        many of its prerequisites are still untaken (its in-degree), and each course taken shows its place in the order.
        Ready courses wait in a first-in, first-out queue, so ties go to whichever became ready first. The dashed red
        arrow is the mistaken prerequisite.
      </p>
    </Figure>
  )
}
