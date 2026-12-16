'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { SCENARIOS, listing, trace } from './exceptionsData'
import { ACCENT, ACCENT_SOFT, BLUE, BLUE_BG, ERR_BG, FADE, OK } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './ExceptionsViz.module.css'

export default function ExceptionsViz() {
  const [id, setId] = useState(SCENARIOS[0].id)
  const [catchNumber, setCatchNumber] = useState(false)
  const [t, setT] = useState(0)
  const scenario = SCENARIOS.find((s) => s.id === id)
  const { events, crashed } = useMemo(() => trace({ contents: scenario.contents, catchNumber }), [scenario, catchNumber])
  const lines = listing(catchNumber)
  const total = events.length
  const e = t > 0 ? events[t - 1] : null
  const done = t >= total
  const unwinding = Boolean(e && e.unwinding)

  const reset = (patch) => {
    if (patch.id) setId(patch.id)
    if (patch.catchNumber !== undefined) setCatchNumber(patch.catchNumber)
    setT(0)
  }

  let status
  if (!e) status = 'main is about to run. Step through it one line at a time.'
  else status = e.note

  const controls = [
    { label: 'Step', onClick: () => setT((v) => Math.min(total, v + 1)), variant: 'primary', disabled: done },
    { label: 'Run all', onClick: () => setT(total), disabled: done },
    { label: 'Reset', onClick: () => setT(0), disabled: t === 0 },
  ]

  const ended = done ? (crashed ? `crashed: ${crashed}` : 'finished normally') : 'running'
  const readouts = [
    { label: 'call stack', value: e && e.stack.length ? e.stack.join(' › ') : 'empty' },
    { label: 'output', value: e && e.output.length ? e.output.join(', ') : 'none' },
    { label: 'program', value: t === 0 ? 'not started' : ended },
  ]

  return (
    <Figure
      eyebrow="Exceptions"
      title="Where an exception goes"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through the normal run first. Then make the file missing: the IOException leaves readFile, passes through loadConfig, runs its finally block, and is caught in main. Then give the file the text abc: the NumberFormatException finds no catch and ends the program. Add the second catch clause and run it again."
    >
      <div className={shared.group} role="group" aria-label="What readFile finds">
        <span className={shared.groupLabel}>the file</span>
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" className={shared.btn} aria-pressed={s.id === id} onClick={() => reset({ id: s.id })}>
            {s.label}
          </button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Catch clauses in main">
        <span className={shared.groupLabel}>main</span>
        <button type="button" className={shared.btn} aria-pressed={catchNumber} onClick={() => reset({ catchNumber: !catchNumber })}>
          also catch NumberFormatException
        </button>
      </div>
      <div className={styles.layout}>
        <ol className={styles.listing} aria-label="The program">
          {lines.map((l, i) => {
            const current = e && e.line === l.id
            const bg = current ? (unwinding ? ERR_BG : BLUE_BG) : 'transparent'
            const edge = current ? (unwinding ? ACCENT : BLUE) : 'transparent'
            return (
              <li key={l.id} data-line={l.id} data-current={current ? 'true' : 'false'} style={{ background: bg, boxShadow: `inset 3px 0 0 ${edge}` }}>
                <span className={styles.num}>{i + 1}</span>
                {l.code}
              </li>
            )
          })}
        </ol>
        <div className={styles.side}>
          <div className={styles.box}>
            <span className={shared.groupLabel}>call stack</span>
            <div className={styles.frames} data-testid="frames">
              {(e ? e.stack : []).map((f, i, arr) => (
                <div key={`${f}-${i}`} className={styles.frame} style={i === arr.length - 1 ? { borderColor: unwinding ? ACCENT : BLUE } : undefined}>
                  {f}()
                </div>
              ))}
              {(!e || !e.stack.length) && <span style={{ color: FADE }}>empty</span>}
            </div>
          </div>
          <div className={styles.box} data-testid="console" style={done && crashed ? { background: ERR_BG, borderColor: ACCENT_SOFT } : undefined}>
            <span className={shared.groupLabel}>console</span>
            <div>
              {(e ? e.output : []).map((o, i) => (
                <div key={`${o}-${i}`} style={{ color: OK }}>
                  {o}
                </div>
              ))}
              {done && crashed && <div style={{ color: ACCENT }}>{events[total - 1].note.replace('Uncaught: ', '')}</div>}
            </div>
          </div>
        </div>
      </div>
      <p className={shared.caption}>
        The highlighted line is the one running. A red highlight means an exception is on its way up: each method it leaves
        is popped off the call stack, and each finally block on the way runs first. The trace comes from running the same
        program with real try, catch and finally, so the order is the language&apos;s, not a script&apos;s. open() and close()
        stand for any resource that must be released.
      </p>
    </Figure>
  )
}
