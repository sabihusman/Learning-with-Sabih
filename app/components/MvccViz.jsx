'use client'

import { useState } from 'react'
import Figure from './Figure'
import { LEVELS, SCRIPT, LAST_STEP, levelById, run } from './mvccData'
import shared from './vizShared.module.css'
import styles from './MvccViz.module.css'

function versionStatus(v) {
  if (v.committedAt === null) return 'not committed'
  return v.committedAt === 0 ? 'committed earlier' : `committed at step ${v.committedAt}`
}

function scriptState(position, step) {
  if (position === step) return 'current'
  return position < step ? 'done' : 'todo'
}

function outcomeText(outcome) {
  if (!outcome) return 'not reached yet'
  return outcome.ok ? `succeeds: writes ${outcome.value}` : 'refused: serialization error'
}

export default function MvccViz() {
  const [levelId, setLevelId] = useState('rc')
  const [step, setStep] = useState(0)

  const level = levelById(levelId)
  const state = run(levelId, step)
  const event = step > 0 ? SCRIPT[step - 1] : null

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(LAST_STEP, s + 1)), disabled: step === LAST_STEP, variant: 'primary' },
    { label: 'Back', onClick: () => setStep((s) => Math.max(0, s - 1)), disabled: step === 0 },
    { label: 'Reset', onClick: () => setStep(0), disabled: step === 0 },
  ]

  const status = event ? `${event.text} ${state.note}` : `${level.label}: ${level.snapshot}. Step through to see which version T1 reads.`

  const readouts = [
    { label: 'level', value: level.label },
    { label: "T1's snapshot taken at", value: state.snapshotAt === null ? 'not yet' : `step ${state.snapshotAt}` },
    { label: 'T1 has read', value: state.reads.length ? state.reads.map((r) => r.value).join(', ') : 'nothing yet' },
    { label: "T1's own update", value: outcomeText(state.outcome) },
  ]

  return (
    <Figure
      eyebrow="Transactions"
      title="One row, several versions"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through at Read Committed and note the three values T1 reads, and when its snapshot is taken each time. Reset, switch to Repeatable Read and step through again. Where do the two runs first differ, and what happens to T1's update at the end?"
    >
      <div className={shared.group} role="group" aria-label="Isolation level">
        {LEVELS.map((l) => (
          <button key={l.id} type="button" className={shared.btn} aria-pressed={l.id === levelId} onClick={() => setLevelId(l.id)}>{l.label}</button>
        ))}
        <span className={styles.rule}>{level.snapshot}</span>
      </div>

      <div className={styles.layout}>
        <ol className={styles.script} aria-label="What the two transactions do">
          {SCRIPT.map((e, i) => {
            const read = state.reads.find((r) => r.step === i + 1)
            return (
              <li key={e.text} data-who={e.who} data-state={scriptState(i + 1, step)}>
                <span className={styles.who}>{e.who}</span>
                <span>{e.text}{read ? ` It gets ${read.value}.` : ''}</span>
              </li>
            )
          })}
        </ol>

        <div className={styles.chain}>
          <p className={styles.chainTitle}>versions of the row, oldest first</p>
          {state.versions.map((v) => (
            <div key={v.id} className={styles.version} data-version={v.id} data-committed={v.committedAt === null ? 'no' : 'yes'} data-seen={state.seenId === v.id ? 'yes' : 'no'}>
              <span className={styles.value}>balance = {v.value}</span>
              <span className={styles.meta}>version {v.id}, written by {v.createdBy}</span>
              <span className={styles.meta}>{versionStatus(v)}</span>
              {state.seenId === v.id && <span className={styles.seen}>T1&apos;s last statement saw this one</span>}
            </div>
          ))}
        </div>
      </div>

      <p className={shared.caption}>
        Every read is worked out from one rule: a statement sees the newest version that was committed before its
        snapshot was taken. For reads, the two levels differ only in when the snapshot is taken. The behaviour matches
        PostgreSQL&apos;s; the step numbers stand in for its internal transaction ids, and old versions that no
        transaction can still see are cleaned up later.
      </p>
    </Figure>
  )
}
