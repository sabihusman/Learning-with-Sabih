'use client'

import { useMemo, useState } from 'react'
import ChoiceGroup from './ChoiceGroup'
import Figure from './Figure'
import { useTickSim } from './useTickSim'
import { MODES, ROWS, framesOf, noteFor } from './walData'
import shared from './vizShared.module.css'
import styles from './WalViz.module.css'

function verdict(value, expected) {
  if (!expected) return null
  return value === expected ? { state: 'right', text: '✓ right' } : { state: 'wrong', text: `✗ should be ${expected}` }
}

function Balances({ pages, compare, expected, testId }) {
  return (
    <div className={styles.balances} data-testid={testId}>
      {ROWS.map((row) => {
        const { value } = pages[row]
        const result = verdict(value, expected?.[row])
        return (
          <div key={row} className={styles.balance} data-row={row} data-dirty={compare ? compare[row].value !== value : false}>
            <div>
              {row} <strong>{value}</strong>
            </div>
            {result && <div className={styles[result.state]}>{result.text}</div>}
          </div>
        )
      })}
    </div>
  )
}

function textOf(record) {
  if (record.kind === 'set') return `${record.tx} ${record.row} ${record.from} → ${record.to}`
  if (record.kind === 'commit') return `${record.tx} commit`
  return `checkpoint, open: ${record.open.join(', ') || 'none'}`
}

function Records({ records, marks = {}, current, empty, testId }) {
  if (records.length === 0) return <div className={styles.empty} data-testid={testId}>{empty}</div>
  return (
    <ol className={styles.records} data-testid={testId}>
      {records.map((r) => (
        <li key={r.lsn} data-record={r.lsn} data-current={r.lsn === current}>
          <span className={styles.lsn}>{r.lsn}</span>
          <span>{textOf(r)}</span>
          {marks[r.lsn] && <span className={styles.mark}>{marks[r.lsn]}</span>}
        </li>
      ))}
    </ol>
  )
}

function Memory({ frame, log }) {
  if (frame.memory === null) return <div className={styles.empty}>empty: the power failed</div>
  const running = frame.phase === 'running'
  return (
    <>
      <Balances pages={frame.memory} compare={frame.disk.table} expected={frame.phase === 'done' ? frame.expected : null} testId="memory" />
      {log && running && (
        <>
          <div className={styles.sub}>log records not on disk yet</div>
          <Records records={frame.buffer} empty="none" testId="buffer" />
        </>
      )}
    </>
  )
}

export default function WalViz() {
  const [mode, setMode] = useState(MODES[0])
  const [crashAt, setCrashAt] = useState(null)
  const frames = useMemo(() => framesOf(mode, crashAt), [mode, crashAt])
  const { sim, setSim, playing, done, advance, togglePlay, reset } = useTickSim({
    initialState: () => ({ tick: 0 }),
    step: (s) => ({ tick: s.tick + 1 }),
    maxTick: frames.length - 1,
    playMs: 2600,
  })
  const frame = frames[sim.tick]

  const crash = () => {
    setCrashAt(sim.tick)
    setSim({ tick: sim.tick + 1 })
  }
  // Going back past the crash takes the crash back too.
  const back = () => {
    if (sim.tick - 1 === crashAt) setCrashAt(null)
    setSim({ tick: sim.tick - 1 })
  }
  const restart = () => {
    reset()
    setCrashAt(null)
  }

  return (
    <Figure
      eyebrow="Write-ahead log"
      title="Cut the power at any step"
      controls={[
        { label: 'Step', onClick: advance, variant: 'primary', disabled: done },
        { label: 'Crash', onClick: crash, disabled: crashAt !== null },
        { label: 'Back', onClick: back, disabled: sim.tick === 0 },
        { label: playing ? 'Pause' : 'Play', onClick: togglePlay, disabled: done },
        { label: 'Reset', onClick: restart, disabled: sim.tick === 0 },
      ]}
      speedControl
      status={noteFor(frames, sim.tick, mode.log)}
      readouts={[
        { label: 'confirmed commits', value: frame.confirmed.length },
        { label: 'records replayed', value: frame.replayed ?? 0 },
        { label: 'changes undone', value: frame.undone ?? 0 },
        { label: 'balances right after the crash', value: frame.phase === 'done' ? `${frame.right} of ${ROWS.length}` : '-' },
      ]}
      tryThis="With the log on, crash right before T1 is confirmed, then right after, and step through each recovery. Then turn the log off and crash after T1 is confirmed. Last, compare the records replayed at the end of a run with and without a checkpoint."
    >
      <ChoiceGroup
        label="database"
        options={MODES}
        value={mode.id}
        onChange={(id) => {
          restart()
          setMode(MODES.find((m) => m.id === id))
        }}
        testPrefix="mode"
      />

      <div className={styles.wrap}>
        <div className={styles.box} data-place="memory">
          <div className={styles.name}>Memory: lost in a crash</div>
          <Memory frame={frame} log={mode.log} />
        </div>
        <div className={`${styles.box} ${styles.disk}`} data-place="log">
          <div className={styles.name}>Log on disk</div>
          <Records
            records={frame.disk.log}
            marks={frame.marks}
            current={frame.record?.lsn}
            empty={mode.log ? 'no records yet' : 'turned off'}
            testId="log"
          />
        </div>
        <div className={`${styles.box} ${styles.disk}`} data-place="table">
          <div className={styles.name}>Table on disk</div>
          <Balances pages={frame.disk.table} testId="table" />
        </div>
      </div>

      <p className={shared.caption}>
        T1 moves 30 from Ada to Ben, T2 takes 60 from Cal and never commits, and T3 adds 25 to Ada. An amber balance is
        not in the table on disk yet. A real database writes whole pages of rows, and also logs its undo work, which is
        left out here.
      </p>
    </Figure>
  )
}
