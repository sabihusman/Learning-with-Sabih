// A small database that keeps a write-ahead log, for the Write-Ahead Log topic.
//
// Three things are kept apart: memory (lost in a crash), the log on disk, and the
// table on disk. recoveryFrames() is given only what is on disk, so the result of
// a crash is worked out and never written down here.
//
// Recovery follows the ARIES order: repeat every change in the log, then undo the
// changes of transactions that never committed. Each page carries the number of
// the last log record applied to it, which is how recovery knows what the table
// already holds.

export const START = { Ada: 100, Ben: 50, Cal: 80 }
export const ROWS = Object.keys(START)

const set = (tx, row, to) => ({ kind: 'set', tx, row, to })
const commit = (tx) => ({ kind: 'commit', tx })
const page = (row) => ({ kind: 'page', row })
const FLUSH = { kind: 'flush' }
const CHECKPOINT = { kind: 'checkpoint' }

// T1 moves 30 from Ada to Ben. T2 takes 60 from Cal and is still open at the end.
// T3 adds 25 to Ada.
const TRANSFER = [set('T1', 'Ada', 70), set('T1', 'Ben', 80), commit('T1')]
const OPEN_CHANGE = set('T2', 'Cal', 20)
const DEPOSIT = [set('T3', 'Ada', 95), commit('T3')]
const BEFORE = [...TRANSFER, FLUSH, OPEN_CHANGE, FLUSH, page('Cal')]
const AFTER = [...DEPOSIT, FLUSH]

export const MODES = [
  { id: 'log', label: 'Log on', log: true, events: [...BEFORE, ...AFTER] },
  { id: 'checkpoint', label: 'Log and checkpoint', log: true, events: [...BEFORE, page('Ada'), page('Ben'), CHECKPOINT, ...AFTER] },
  { id: 'none', label: 'Log off', log: false, events: [...TRANSFER, OPEN_CHANGE, page('Cal'), ...DEPOSIT] },
]

const freshPages = () => Object.fromEntries(ROWS.map((row) => [row, { value: START[row], lsn: 0 }]))

const initial = () => ({
  phase: 'running',
  event: null,
  memory: freshPages(),
  buffer: [],
  disk: { log: [], table: freshPages() },
  open: [],
  confirmed: [],
})

const nextLsn = (s) => s.disk.log.length + s.buffer.length + 1
const without = (list, gone) => list.filter((x) => !gone.includes(x))

function flush(s) {
  const landed = s.buffer.filter((r) => r.kind === 'commit').map((r) => r.tx)
  return { ...s, buffer: [], disk: { ...s.disk, log: [...s.disk.log, ...s.buffer] }, confirmed: [...s.confirmed, ...landed] }
}

const APPLY = {
  set(s, { tx, row, to }, log) {
    const record = { lsn: nextLsn(s), kind: 'set', tx, row, from: s.memory[row].value, to }
    return {
      ...s,
      memory: { ...s.memory, [row]: { value: to, lsn: log ? record.lsn : 0 } },
      buffer: log ? [...s.buffer, record] : s.buffer,
      open: s.open.includes(tx) ? s.open : [...s.open, tx],
    }
  },
  // With a log, a commit is only confirmed when its record reaches the disk.
  commit(s, { tx }, log) {
    const open = without(s.open, [tx])
    if (!log) return { ...s, open, confirmed: [...s.confirmed, tx] }
    return { ...s, open, buffer: [...s.buffer, { lsn: nextLsn(s), kind: 'commit', tx }] }
  },
  flush,
  page: (s, { row }) => ({ ...s, disk: { ...s.disk, table: { ...s.disk.table, [row]: s.memory[row] } } }),
  checkpoint: (s) => flush({ ...s, buffer: [...s.buffer, { lsn: nextLsn(s), kind: 'checkpoint', open: s.open }] }),
}

// Every state of a run, from the start to its last event.
export function runFrames(events, log) {
  const frames = [initial()]
  for (const event of events) frames.push({ ...APPLY[event.kind](frames.at(-1), event, log), event })
  return frames
}

export function recoveryFrames(disk) {
  const { log } = disk
  const frames = []
  let state = { phase: 'crashed', memory: null, record: null, marks: {}, replayed: 0, undone: 0 }
  const push = (change) => {
    state = { ...state, ...change }
    frames.push(state)
  }
  const mark = (record, word) => ({ ...state.marks, [record.lsn]: word })
  const put = (record, value) => ({ ...state.memory, [record.row]: { value, lsn: record.lsn } })

  push({})
  push({ phase: 'loaded', memory: disk.table })

  const checkpoint = log.findLast((r) => r.kind === 'checkpoint')
  const tail = log.filter((r) => r.lsn > (checkpoint?.lsn ?? 0))
  for (const record of tail) {
    const replayed = state.replayed + 1
    if (record.kind === 'commit') {
      push({ phase: 'redo', record, replayed, marks: mark(record, 'committed') })
    } else if (state.memory[record.row].lsn >= record.lsn) {
      push({ phase: 'redo', record, replayed, marks: mark(record, 'already in the table') })
    } else {
      push({ phase: 'redo', record, replayed, marks: mark(record, 'redone'), memory: put(record, record.to) })
    }
  }

  const seen = [...(checkpoint?.open ?? []), ...tail.map((r) => r.tx)]
  const losers = without(seen, tail.filter((r) => r.kind === 'commit').map((r) => r.tx))
  for (const record of log.filter((r) => r.kind === 'set' && losers.includes(r.tx)).reverse()) {
    push({ phase: 'undo', record, undone: state.undone + 1, marks: mark(record, 'undone'), memory: put(record, record.from) })
  }

  push({ phase: 'done', record: null })
  return frames
}

// What the balances should be: every confirmed transaction, and nothing else.
export function expectedBalances(events, confirmed) {
  const balances = { ...START }
  for (const e of events) if (e.kind === 'set' && confirmed.includes(e.tx)) balances[e.row] = e.to
  return balances
}

// The run up to the crash, then the recovery from what was on disk at that step.
export function framesOf(mode, crashAt = null) {
  const run = runFrames(mode.events, mode.log)
  if (crashAt === null) return run
  const last = run[crashAt]
  const expected = expectedBalances(mode.events, last.confirmed)
  const recovery = recoveryFrames(last.disk).map((f) => {
    const right = f.phase === 'done' ? ROWS.filter((row) => f.memory[row].value === expected[row]).length : null
    return { ...f, buffer: [], disk: last.disk, open: [], confirmed: last.confirmed, expected, right }
  })
  return [...run.slice(0, crashAt + 1), ...recovery]
}

const RUNNING_NOTES = {
  set: (e, log) => `${e.tx} changes ${e.row} to ${e.to}. ${log ? 'The new balance and its log record are' : 'The new balance is'} only in memory.`,
  commit: (e, log) =>
    log
      ? `${e.tx} asks to commit. Its commit record is still in memory, so the database does not answer yet.`
      : `${e.tx} asks to commit, and the database answers at once: confirmed. Nothing has been written to disk.`,
  checkpoint: () => 'Checkpoint: the table on disk now holds every change so far, and the log says so. T2 is noted as still open.',
}

function flushNote(before, after) {
  const landed = without(after.confirmed, before.confirmed)
  if (landed.length > 0) return `The log is written to disk. The commit record of ${landed[0]} is safe, so the database answers: confirmed.`
  return 'The log is written to disk first, because the database is about to write a changed row to the table.'
}

function pageNote(frame, log) {
  const { row } = frame.event
  const { value } = frame.memory[row]
  if (row !== 'Cal') return `For the checkpoint, the database writes ${row}, ${value}, to the table on disk.`
  const undo = log ? 'The log on disk still knows the old balance.' : 'Nothing on disk remembers the old balance.'
  return `The database writes Cal, ${value}, to the table on disk to free memory, although T2 has not committed. ${undo}`
}

function runningNote(frame, before, log) {
  const { event } = frame
  if (event === null) return 'Memory and the table on disk agree. Step through the work, and crash whenever you like.'
  if (event.kind === 'flush') return flushNote(before, frame)
  if (event.kind === 'page') return pageNote(frame, log)
  return RUNNING_NOTES[event.kind](event, log)
}

function redoNote({ record, marks }) {
  if (record.kind === 'commit') return `Record ${record.lsn}: ${record.tx} committed, so its changes stay.`
  if (marks[record.lsn] === 'redone') return `Record ${record.lsn}: set ${record.row} to ${record.to}. The table did not have this change, so it is redone.`
  return `Record ${record.lsn}: set ${record.row} to ${record.to}. The table already has this change, so there is nothing to do.`
}

function doneNote({ right, disk }) {
  if (right === ROWS.length) return 'Recovery is done. Every confirmed change is there, and nothing else.'
  const why = disk.log.length === 0 ? 'With no log, the database cannot tell that anything is missing.' : ''
  return `The database is running again, but only ${right} of ${ROWS.length} balances are right. ${why}`.trim()
}

// frames[i] in words.
export function noteFor(frames, i, log) {
  const frame = frames[i]
  switch (frame.phase) {
    case 'running':
      return runningNote(frame, frames[i - 1], log)
    case 'crashed':
      return 'The power fails. Everything in memory is gone. Only the two boxes on disk are left.'
    case 'loaded':
      return 'The database starts again and reads the table from disk. The balances can be old, or half finished.'
    case 'redo':
      return redoNote(frame)
    case 'undo':
      return `${frame.record.tx} never committed, so its change is undone: ${frame.record.row} goes back to ${frame.record.from}.`
    default:
      return doneNote(frame)
  }
}
