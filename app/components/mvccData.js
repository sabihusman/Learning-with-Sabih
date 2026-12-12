// Multi-version concurrency control in miniature. A row is kept as a chain of versions.
// An update does not overwrite: it adds a version. Each read sees the newest version
// that was committed before the reader's snapshot was taken. The only thing that
// differs between the two levels here is WHEN the snapshot is taken:
//   Read Committed : a new snapshot for every statement
//   Repeatable Read: one snapshot, taken at the transaction's first statement
// Every read below is computed from that rule, not written in.

export const LEVELS = [
  { id: 'rc', label: 'Read Committed', snapshot: 'a new snapshot for each statement' },
  { id: 'rr', label: 'Repeatable Read', snapshot: 'one snapshot for the whole transaction' },
]
export const levelById = (id) => LEVELS.find((l) => l.id === id)

// The script: what the two transactions do, in order. Time is the step number.
// T1 is the reader; T2 changes the row underneath it.
export const SCRIPT = [
  { who: 'T1', kind: 'begin', text: 'T1 begins.' },
  { who: 'T1', kind: 'read', text: 'T1 reads the balance.' },
  { who: 'T2', kind: 'update', value: 150, text: 'T2 begins and sets the balance to 150. It has not committed.' },
  { who: 'T1', kind: 'read', text: 'T1 reads the balance again.' },
  { who: 'T2', kind: 'commit', text: 'T2 commits.' },
  { who: 'T1', kind: 'read', text: 'T1 reads the balance a third time.' },
  { who: 'T1', kind: 'update', add: 10, text: 'T1 adds 10 to the balance.' },
]
export const LAST_STEP = SCRIPT.length

// The version already there before either transaction starts.
const INITIAL_VERSION = { id: 1, value: 100, createdBy: 'an earlier transaction', committedAt: 0 }

// The newest version whose creator had committed by the time the snapshot was taken.
export function visibleVersion(versions, snapshotAt) {
  const committed = versions.filter((v) => v.committedAt !== null && v.committedAt <= snapshotAt)
  return committed[committed.length - 1]
}

// The newest committed version, whatever any snapshot says.
export function latestCommitted(versions) {
  const committed = versions.filter((v) => v.committedAt !== null)
  return committed[committed.length - 1]
}

// Run the first `steps` events at a level. Returns the version chain, T1's snapshot,
// what each of T1's reads returned, and how T1's own update ended.
export function run(levelId, steps = LAST_STEP) {
  const versions = [{ ...INITIAL_VERSION }]
  const reads = []
  let snapshotAt = null // when T1's current snapshot was taken
  let seenId = null // the version T1's latest statement saw
  let outcome = null
  let note = ''

  SCRIPT.slice(0, steps).forEach((event, i) => {
    const now = i + 1
    // a T1 statement takes a snapshot: every time at Read Committed, once at Repeatable Read
    const takesSnapshot = event.who === 'T1' && event.kind !== 'begin' && (levelId === 'rc' || snapshotAt === null)
    if (takesSnapshot) snapshotAt = now

    if (event.who === 'T2' && event.kind === 'update') {
      versions.push({ id: versions.length + 1, value: event.value, createdBy: 'T2', committedAt: null })
      note = 'The old version stays. The new one is not committed, so no other transaction can see it.'
    } else if (event.who === 'T2' && event.kind === 'commit') {
      versions.find((v) => v.createdBy === 'T2').committedAt = now
      note = 'The new version is now committed. Whether T1 sees it depends on when T1 takes its snapshot.'
    } else if (event.who === 'T1' && event.kind === 'read') {
      const seen = visibleVersion(versions, snapshotAt)
      seenId = seen.id
      reads.push({ step: now, value: seen.value, versionId: seen.id })
      note = `Snapshot taken at step ${snapshotAt}. The newest version committed by then is version ${seen.id}, so T1 reads ${seen.value}.`
    } else if (event.who === 'T1' && event.kind === 'update') {
      const seen = visibleVersion(versions, snapshotAt)
      const latest = latestCommitted(versions)
      seenId = seen.id
      if (seen.id === latest.id) {
        versions.push({ id: versions.length + 1, value: seen.value + event.add, createdBy: 'T1', committedAt: null })
        outcome = { ok: true, value: seen.value + event.add }
        note = `T1 sees version ${seen.id}, which is the latest, and writes ${seen.value + event.add} as a new version.`
      } else {
        outcome = { ok: false }
        note = `T1's snapshot shows version ${seen.id}, but version ${latest.id} has been committed since. The update is refused with a serialization error, and T1 must start again.`
      }
    } else {
      note = 'No snapshot yet: one is taken when T1 runs its first statement.'
    }
  })

  return { versions, reads, snapshotAt, seenId, outcome, note }
}
