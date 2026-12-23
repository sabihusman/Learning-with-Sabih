'use client'

import { useState } from 'react'
import Figure from './Figure'
import { SCENARIOS, explain } from './explainData'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './ExplainAnalyzeViz.module.css'

const num = (x) => Math.round(x).toLocaleString('en-US')
const MODES = [
  { id: 'explain', label: 'EXPLAIN' },
  { id: 'analyze', label: 'EXPLAIN ANALYZE' },
]

export default function ExplainAnalyzeViz() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id)
  const [mode, setMode] = useState('explain')

  const plan = explain(scenarioId)
  const ran = mode === 'analyze'
  const off = plan.misestimate > 1

  let status = `EXPLAIN does not run the query. The planner expects ${num(plan.scenario.estimated)} matching customers and picks ${plan.planName}, the cheaper plan for that many.`
  if (ran && off) {
    status = `The planner expected ${num(plan.scenario.estimated)} matching customers and there were ${num(plan.scenario.actual)}. Its ${plan.planName} took ${num(plan.actualMs)} ms; a ${plan.otherPlan.planName} would have taken ${num(plan.otherPlan.actualMs)} ms.`
  } else if (ran) {
    status = `The estimate was right: ${num(plan.scenario.actual)} matching customers. The ${plan.planName} took ${num(plan.actualMs)} ms; a ${plan.otherPlan.planName} would have taken ${num(plan.otherPlan.actualMs)} ms.`
  }

  const readouts = [
    { label: 'plan chosen', value: plan.planName },
    { label: 'estimated cost', value: num(plan.estimatedCost) },
    { label: 'estimated rows out', value: num(plan.estimatedRows) },
    { label: 'actual rows out', value: ran ? num(plan.actualRows) : 'not run' },
    { label: 'actual time', value: ran ? `${num(plan.actualMs)} ms` : 'not run' },
  ]

  return (
    <Figure
      eyebrow="Planning"
      title="The plan, and what happened when it ran"
      status={status}
      readouts={readouts}
      tryThis="Read the plan under EXPLAIN, then switch to EXPLAIN ANALYZE and compare estimated rows with actual rows on each line. Do that for all three sets of statistics. In which one do the two columns disagree, and what did it cost?"
    >
      <div className={shared.group} role="group" aria-label="Statistics">
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" className={shared.btn} aria-pressed={s.id === scenarioId} onClick={() => setScenarioId(s.id)}>{s.label}</button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Command">
        {MODES.map((m) => (
          <button key={m.id} type="button" className={shared.btn} aria-pressed={m.id === mode} onClick={() => setMode(m.id)}>{m.label}</button>
        ))}
      </div>

      <div className={shared.scroll}>
        <table className={styles.plan} data-mode={mode}>
          <thead>
            <tr>
              <th scope="col">step</th>
              <th scope="col" className={styles.numCol}>estimated rows</th>
              <th scope="col" className={styles.numCol}>actual rows</th>
              <th scope="col">when it ran (0 to {ran ? num(plan.actualMs) : '?'} ms)</th>
            </tr>
          </thead>
          <tbody>
            <tr data-step="top">
              <td className={styles.stepName}>{plan.planName}</td>
              <td className={styles.numCol}>{num(plan.estimatedRows)}</td>
              <td className={styles.numCol} data-off={ran && off ? 'yes' : 'no'}>{ran ? num(plan.actualRows) : ''}</td>
              <td><span className={styles.track}>{ran && <span className={styles.bar} data-top="yes" style={{ left: '0%', width: '100%' }} />}</span></td>
            </tr>
            {plan.steps.map((s) => (
              <tr key={s.id} data-step={s.id}>
                <td className={styles.stepName} style={{ paddingLeft: `${8 + s.depth * 16}px` }}>{s.label}</td>
                <td className={styles.numCol}>{num(s.estimatedRows)}</td>
                <td className={styles.numCol} data-off={ran && s.actualRows !== s.estimatedRows ? 'yes' : 'no'}>{ran ? num(s.actualRows) : ''}</td>
                <td>
                  <span className={styles.track}>
                    {ran && <span className={styles.bar} style={{ left: `${r2((s.startMs / plan.actualMs) * 100)}%`, width: `${Math.max(r2(((s.endMs - s.startMs) / plan.actualMs) * 100), 0.6)}%` }} />}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={shared.caption}>
        This is a small stated cost model, not output from a database. 100,000 customers and 2,000,000 orders, 20
        per customer, with an index on the orders&apos; customer id. The planner picks the plan with the lower
        estimated cost; the run charges the same model for the actual rows, with steps one after another. Real
        output has the same parts: a plan tree, estimated cost and rows, and under ANALYZE the actual rows and time, but
        PostgreSQL shows a repeated step per run, with a loops count, where this figure shows totals.
      </p>
    </Figure>
  )
}
