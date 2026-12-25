'use client'

import { useMemo, useState } from 'react'
import ChoiceGroup from './ChoiceGroup'
import Figure from './Figure'
import { useTickSim } from './useTickSim'
import { RUNS, changesIn, choicesFor, commandText, filesOnHead, framesOf, headId, layout, linesOf, nameOf } from './gitGraphData'
import { BLUE, CARD, FADE, INK } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './GitGraphViz.module.css'

// Must match the row height in the stylesheet.
const ROW = 40
const LANE = 18
const RADIUS = 6
// A short straight end, so every arrowhead points straight up.
const STEM = 7

const xOf = (lane) => LANE / 2 + 2 + lane * LANE
const yOf = (row) => ROW / 2 + row * ROW

function nodeColor(commit) {
  if (commit.left) return FADE
  return commit.lane === 0 ? INK : BLUE
}

// From the child up to its parent. It changes lane between two rows, so it never
// crosses another commit.
function edgePath({ child, parent, via }) {
  const [x1, y1] = [xOf(child.lane), yOf(child.row) - RADIUS]
  const [x2, y2] = [xOf(parent.lane), yOf(parent.row) + RADIUS + 2]
  if (child.lane === parent.lane) return `M ${x1} ${y1} V ${y2}`
  const [from, to] = via === child.lane ? [yOf(parent.row + 1) - RADIUS, y2 + STEM] : [y1, yOf(child.row - 1) + RADIUS]
  const middle = (from + to) / 2
  return `M ${x1} ${y1} V ${from} C ${x1} ${middle} ${x2} ${middle} ${x2} ${to} V ${y2}`
}

function Lanes({ rows, edges, lanes }) {
  return (
    <svg className={styles.lanes} width={xOf(lanes - 1) + LANE / 2 + 2} height={rows.length * ROW} aria-hidden="true">
      <defs>
        <marker id="git-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={FADE} />
        </marker>
      </defs>
      {edges.map((e) => (
        <path key={e.key} data-edge={e.key} d={edgePath(e)} fill="none" stroke={FADE} strokeWidth={1.5} strokeDasharray={e.left ? '3 3' : undefined} markerEnd="url(#git-arrow)" />
      ))}
      {rows.map((c) => (
        <circle key={c.id} cx={xOf(c.lane)} cy={yOf(c.row)} r={RADIUS} fill={c.left ? CARD : nodeColor(c)} stroke={nodeColor(c)} strokeWidth={1.5} strokeDasharray={c.left ? '3 2' : undefined} />
      ))}
    </svg>
  )
}

function parentsText(state, commit) {
  if (commit.parents.length === 0) return 'no parent'
  const names = commit.parents.map((id) => nameOf(state, id)).join(' and ')
  return `${commit.parents.length === 1 ? 'parent' : 'parents'} ${names}`
}

function Commit({ state, commit, isNew }) {
  const tags = Object.keys(state.branches).filter((name) => state.branches[name] === commit.id)
  return (
    <li data-commit={commit.name} data-new={isNew} data-left={commit.left}>
      <div className={styles.line}>
        <strong>{commit.name}</strong>
        <span className={styles.id}>{commit.id.slice(0, 7)}</span>
        {tags.map((name) => (
          <span key={name} className={styles.tag} data-branch={name} data-head={name === state.head}>
            {name}
          </span>
        ))}
        {commit.left && <span className={styles.note}>left behind</span>}
      </div>
      <div className={styles.note}>
        {commit.message}, {parentsText(state, commit)}
      </div>
    </li>
  )
}

function Files({ state }) {
  return (
    <div className={styles.files} data-testid="files">
      <div className={styles.name}>
        Files on {state.head}, from commit {nameOf(state, headId(state))}
      </div>
      {Object.entries(filesOnHead(state)).map(([file, text]) => (
        <div key={file}>
          {file}: {linesOf(text).join(', ')}
        </div>
      ))}
    </div>
  )
}

const listOf = (items) => items.join(', ') || 'none'

export default function GitGraphViz() {
  const [picked, setPicked] = useState(RUNS[0])
  const [own, setOwn] = useState([])
  const isOwn = picked.id === 'own'
  const commands = isOwn ? own : picked.commands
  const frames = useMemo(() => framesOf(commands), [commands])
  const { sim, setSim, playing, done, advance, togglePlay, reset } = useTickSim({
    initialState: () => ({ tick: 0 }),
    step: (s) => ({ tick: s.tick + 1 }),
    maxTick: frames.length - 1,
    playMs: 2600,
  })
  const state = frames[sim.tick]
  const drawing = layout(state)
  const { added, moved } = changesIn(frames[sim.tick - 1], state)

  const restart = () => {
    reset()
    setOwn([])
  }
  const give = (command) => {
    setOwn([...own, command])
    setSim({ tick: sim.tick + 1 })
  }
  const back = () => {
    setOwn(own.slice(0, -1))
    setSim({ tick: sim.tick - 1 })
  }

  const step = { label: 'Step', onClick: advance, variant: 'primary', disabled: done }
  const play = { label: playing ? 'Pause' : 'Play', onClick: togglePlay, disabled: done }
  const undo = { label: 'Back', onClick: back, disabled: sim.tick === 0 }
  const clear = { label: 'Reset', onClick: restart, disabled: sim.tick === 0 }

  return (
    <Figure
      eyebrow="Git"
      title="Watch the names and the commits"
      controls={isOwn ? [undo, clear] : [step, undo, play, clear]}
      speedControl={!isOwn}
      status={state.note}
      readouts={[
        { label: 'current branch (HEAD)', value: state.head },
        { label: 'new commits', value: listOf(added) },
        { label: 'names moved', value: listOf(moved) },
        { label: 'commits stored', value: state.commits.length },
      ]}
      tryThis="Run Merge to the end and note the files on main. Then run Rebase to the end and compare the files, the ids and the parents. In Your own, commit on both branches first, then choose Merge or Rebase."
    >
      <ChoiceGroup
        label="run"
        options={RUNS}
        value={picked.id}
        onChange={(id) => {
          restart()
          setPicked(RUNS.find((r) => r.id === id))
        }}
        testPrefix="run"
      />
      {isOwn && (
        <fieldset className={`${shared.group} ${shared.fieldset}`}>
          <legend className={shared.groupLabel}>next command</legend>
          {choicesFor(state).map((c) => (
            <button key={c.label} type="button" className={shared.btn} disabled={c.full} onClick={() => give(c.command)}>
              {c.label}
            </button>
          ))}
        </fieldset>
      )}

      <div className={styles.wrap}>
        <div className={styles.command} data-testid="command">
          {state.command ? `$ ${commandText(state.command)}` : 'before the first command'}
        </div>
        <div className={styles.graph}>
          <Lanes {...drawing} />
          <ol className={styles.commits} aria-label="Commits, oldest first">
            {drawing.rows.map((c) => (
              <Commit key={c.id} state={state} commit={c} isNew={added.includes(c.name)} />
            ))}
          </ol>
        </div>
        <Files state={state} />
      </div>

      <p className={shared.caption}>
        Oldest commit on top, and each arrow points to the parent. The dark label is the current branch, the one HEAD
        names. The letters are for this page only: Git knows a commit by its id, shown here by the first 7 of its 40
        characters.
      </p>
    </Figure>
  )
}
