'use client'

import { useState } from 'react'
import Figure from './Figure'
import { SCENARIOS, code, outcome } from './genericsData'
import { ACCENT, AMBER_TEXT, FADE, OK } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './GenericsViz.module.css'

const COLOUR = { ok: OK, warning: AMBER_TEXT, error: ACCENT }

export default function GenericsViz() {
  const [id, setId] = useState(SCENARIOS[0].id)
  const [t, setT] = useState(0)
  const scenario = SCENARIOS.find((s) => s.id === id)
  const o = outcome(scenario)
  // step 1 compiles every line at once; later steps run one line each, if it compiled
  const total = o.compiled ? 1 + o.run.length : 1
  const compiledShown = t >= 1
  const ranTo = Math.max(0, t - 1)

  const choose = (next) => {
    setId(next)
    setT(0)
  }

  let status
  if (t === 0) status = 'The compiler checks every line before anything runs. Step to compile.'
  else if (!o.compiled) status = `Compile error on line ${o.firstError + 1}: ${o.verdicts[o.firstError].message}. The program never runs.`
  else if (t === 1) status = o.warnings ? `Compiles with ${o.warnings} unchecked ${o.warnings === 1 ? 'warning' : 'warnings'}. Step to run it.` : 'Compiles cleanly. Step to run it.'
  else if (o.crash >= 0 && ranTo > o.crash) status = `Runs until line ${o.crash + 1}, then: ${o.run[o.crash].note}.`
  else if (ranTo >= o.run.length) status = 'Runs to the end with no error.'
  else status = `Ran line ${ranTo}${o.run[ranTo - 1]?.note ? `: ${o.run[ranTo - 1].note}` : ''}.`

  const compileValue = !compiledShown ? 'not yet' : o.compiled ? (o.warnings ? `ok, ${o.warnings} warnings` : 'ok') : `error on line ${o.firstError + 1}`
  let runValue = 'not started'
  if (compiledShown && !o.compiled) runValue = 'never runs'
  else if (ranTo > 0) runValue = o.crash >= 0 && ranTo > o.crash ? `exception on line ${o.crash + 1}` : ranTo >= o.run.length ? 'finished' : `line ${ranTo}`

  const controls = [
    { label: 'Step', onClick: () => setT((v) => Math.min(total, v + 1)), variant: 'primary', disabled: t >= total },
    { label: 'Run all', onClick: () => setT(total), disabled: t >= total },
    { label: 'Reset', onClick: () => setT(0), disabled: t === 0 },
  ]
  const readouts = [
    { label: 'compiler', value: compileValue },
    { label: 'run', value: runValue },
    { label: 'casts written', value: String(scenario.statements.filter((s) => s.cast).length) },
  ]

  return (
    <Figure
      eyebrow="Generics"
      title="Caught when compiling, or when running"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Run the raw List: it compiles, then fails on the last line. Run the same lines as List<String>: the compiler stops at names.add(42) and nothing runs. Then try the fixed version, the List<Integer> passed off as a List<Number>, and erasure."
    >
      <div className={shared.group} role="group" aria-label="Choose the code">
        <span className={shared.groupLabel}>code</span>
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" className={shared.btn} aria-pressed={s.id === id} onClick={() => choose(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">code</th>
              <th scope="col">compile</th>
              <th scope="col">run</th>
            </tr>
          </thead>
          <tbody>
            {scenario.statements.map((st, i) => {
              const v = o.verdicts[i]
              const ran = o.compiled && i < ranTo
              const r = o.run[i]
              const runText = !compiledShown ? '' : !o.compiled ? 'not run' : ran ? (r ? (r.ok ? r.note ?? 'ok' : r.note) : 'not reached') : ''
              const runColour = ran && r && !r.ok ? ACCENT : ran ? OK : FADE
              return (
                <tr key={`${id}-${i}`} data-testid="line" data-compile={compiledShown ? v.level : 'pending'} data-run={ran ? (r ? (r.ok ? 'ok' : 'crash') : 'skipped') : 'pending'}>
                  <td style={{ color: FADE }}>{i + 1}</td>
                  <td className={styles.code}>{code(st)}</td>
                  <td style={{ color: compiledShown ? COLOUR[v.level] : FADE, fontWeight: v.level === 'error' && compiledShown ? 700 : 400 }}>
                    {compiledShown ? (v.message ? `${v.level}: ${v.message}` : 'ok') : ''}
                  </td>
                  <td style={{ color: runColour, fontWeight: ran && r && !r.ok ? 700 : 400 }}>{runText}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className={shared.caption}>
        The compile column is the Java compiler&apos;s verdict on each line, worked out before anything runs; one error and
        the program is never run. The run column shows each line as it executes, with the values the list really holds.
        At run time the generic types are gone: every list is a plain ArrayList. Messages are shortened from javac and the
        JVM. The raw-type warnings appear in full with the -Xlint:unchecked option.
      </p>
    </Figure>
  )
}
