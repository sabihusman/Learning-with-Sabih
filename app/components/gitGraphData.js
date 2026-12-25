import { commitId } from './gitObjectId'

// A small Git: commits, branch names and HEAD. Every command returns a new
// state and never changes a commit, so a merge or a rebase is worked out from
// the graph and not scripted. The ids are the ones real Git gives these commits
// (the spec runs the same commands in a real repository and compares).

const START_TIME = 1700000000

// main only ever adds to hours.txt and the other branches to a file of their
// own, so no two branches change the same lines.
const DAYS = ['Mon 9-5', 'Tue 9-5', 'Wed 9-5', 'Thu 9-5', 'Fri 9-5', 'Sat 9-1', 'Sun 9-1', 'Jan 1 shut', 'Dec 25 shut']
const DISHES = ['Soup', 'Salad', 'Bread', 'Tea', 'Cake', 'Pie', 'Rice', 'Eggs', 'Figs', 'Nuts']
const WORK = {
  main: { file: 'hours.txt', items: DAYS },
  feature: { file: 'menu.txt', items: DISHES },
  friend: { file: 'notes.txt', items: ['Note 1', 'Note 2', 'Note 3'] },
}

export const commitOf = (state, id) => state.commits.find((c) => c.id === id)
export const nameOf = (state, id) => commitOf(state, id).name
export const headId = (state) => state.branches[state.head]
export const filesOnHead = (state) => commitOf(state, headId(state)).files
export const linesOf = (text) => text.split('\n').filter(Boolean)

// Every commit that can be reached from these ids by following parents.
export function reachable(state, ids) {
  const seen = new Set()
  const stack = [...ids]
  while (stack.length > 0) {
    const id = stack.pop()
    if (seen.has(id)) continue
    seen.add(id)
    stack.push(...commitOf(state, id).parents)
  }
  return seen
}

export const isAncestor = (state, a, b) => reachable(state, [b]).has(a)

// The latest commit that both sides have. Commits are kept in the order they
// were made, and a parent always comes before its child.
export function mergeBase(state, a, b) {
  const left = reachable(state, [a])
  const right = reachable(state, [b])
  return state.commits.findLast((c) => left.has(c.id) && right.has(c.id))
}

// Three-way merge, one file at a time: a file that only one side changed is
// taken from that side.
export function mergeFiles(base, ours, theirs) {
  const merged = {}
  for (const file of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
    if (ours[file] !== base[file] && theirs[file] !== base[file] && ours[file] !== theirs[file]) {
      throw new Error(`conflict in ${file}`)
    }
    merged[file] = ours[file] === base[file] ? theirs[file] : ours[file]
  }
  return merged
}

const letters = (state) => state.commits.filter((c) => c.kind === 'change').length
const merges = (state) => state.commits.filter((c) => c.kind === 'merge').length

function addCommit(state, commit) {
  const made = { authored: state.time, ...commit, committed: state.time, lane: state.head === 'main' ? 0 : 1 }
  const id = commitId(made)
  return { ...state, commits: [...state.commits, { id, ...made }], tip: id }
}

const moveHead = ({ tip, ...state }) => ({ ...state, branches: { ...state.branches, [state.head]: tip } })

function change(state, item, file) {
  const files = state.tip ? commitOf(state, state.tip).files : {}
  return addCommit(state, {
    kind: 'change',
    name: String.fromCodePoint(65 + letters(state)),
    message: `Add ${item}`,
    parents: state.tip ? [state.tip] : [],
    files: { ...files, [file]: `${files[file] ?? ''}${item}\n` },
  })
}

function commit(state) {
  const { file, items } = WORK[state.head]
  const count = linesOf(filesOnHead(state)[file] ?? '').length
  const next = moveHead(change({ ...state, tip: headId(state) }, items[count], file))
  const { name, parents } = commitOf(next, headId(next))
  return { ...next, note: `New commit ${name}, with parent ${nameOf(next, parents[0])}. Git moved the name ${state.head} to it. No other name moved.` }
}

function branch(state, name) {
  const at = headId(state)
  return {
    ...state,
    branches: { ...state.branches, [name]: at },
    head: name,
    note: `A new name, ${name}, for commit ${nameOf(state, at)}, and HEAD now names it. No commit was made.`,
  }
}

function switchTo(state, name) {
  const note = `HEAD now names ${name}, so the files are the ones in commit ${nameOf(state, state.branches[name])}. No commit was made, and no branch moved.`
  return { ...state, head: name, note }
}

function fastForward(state, other) {
  const from = nameOf(state, headId(state))
  const next = moveHead({ ...state, tip: state.branches[other] })
  return { ...next, note: `${state.head} had nothing that ${other} lacks, so Git only moved the name ${state.head} from ${from} to ${nameOf(next, headId(next))}. No new commit.` }
}

function merge(state, other) {
  const ours = headId(state)
  const theirs = state.branches[other]
  if (isAncestor(state, theirs, ours)) return { ...state, note: `Nothing to merge: ${state.head} already has every commit of ${other}.` }
  if (isAncestor(state, ours, theirs)) return fastForward(state, other)

  const count = merges(state)
  const next = moveHead(
    addCommit(state, {
      kind: 'merge',
      name: count === 0 ? 'M' : `M${count + 1}`,
      message: `Merge ${other}`,
      parents: [ours, theirs],
      files: mergeFiles(mergeBase(state, ours, theirs).files, commitOf(state, ours).files, commitOf(state, theirs).files),
    }),
  )
  const names = [ours, theirs].map((id) => nameOf(state, id)).join(' and ')
  return { ...next, note: `Both branches have commits of their own, so Git made ${nameOf(next, headId(next))} with two parents, ${names}. No other commit is new or changed.` }
}

// Copy one commit onto the tip: the same change, a new parent, so a new id.
function replay(state, old) {
  const base = commitOf(state, old.parents[0]).files
  return addCommit(state, {
    kind: 'copy',
    name: `${old.name}'`,
    message: old.message,
    authored: old.authored,
    parents: [state.tip],
    files: mergeFiles(base, commitOf(state, state.tip).files, old.files),
  })
}

function rebase(state, onto) {
  const top = state.branches[onto]
  const theirs = reachable(state, [top])
  const mine = reachable(state, [headId(state)])
  const own = state.commits.filter((c) => mine.has(c.id) && !theirs.has(c.id))
  const hasMerge = own.some((c) => c.kind === 'merge')
  if (mine.has(top) && !hasMerge) return { ...state, note: `Nothing to do: ${state.head} already starts from the last commit of ${onto}.` }
  if (own.length === 0) return fastForward(state, onto)

  let next = { ...state, tip: top }
  const copied = []
  for (const c of own.filter((o) => o.kind !== 'merge')) {
    if (c.parents[0] === next.tip) next.tip = c.id
    else {
      next = replay(next, c)
      copied.push(c.name)
    }
  }
  next = moveHead(next)
  const copies = copied.map((name) => `${name}'`)
  const what = copied.length > 0 ? `Git copied ${copied.join(' and ')} as ${copies.join(' and ')}, starting from ${nameOf(state, top)}. Each copy has a new id. ` : ''
  return { ...next, note: `${what}The name ${state.head} moved to ${nameOf(next, headId(next))}. The old commits are still stored, but no branch leads to them.` }
}

const ACTIONS = { commit, branch, switch: switchTo, merge, rebase }

// Commits that no branch leads to any more, with the number of the rebase that
// left them behind. The figure puts them in a lane of their own.
function markLeft(state) {
  const live = reachable(state, Object.values(state.branches))
  const fresh = state.commits.filter((c) => !live.has(c.id) && !(c.id in state.left))
  if (fresh.length === 0) return state
  const group = Math.max(0, ...Object.values(state.left)) + 1
  return { ...state, left: { ...state.left, ...Object.fromEntries(fresh.map((c) => [c.id, group])) } }
}

export function run(state, command) {
  const next = ACTIONS[command.do]({ ...state, time: state.time + 60 }, command.name)
  return markLeft({ ...next, command })
}

export function startState() {
  const empty = { commits: [], branches: {}, head: 'main', left: {}, time: START_TIME }
  const one = change(empty, DISHES[0], 'menu.txt')
  const two = moveHead(change({ ...one, time: START_TIME + 60 }, DAYS[0], 'hours.txt'))
  return { ...two, command: null, note: 'Two commits. B points to its parent, A. The name main points to B, and HEAD says that main is the current branch.' }
}

const FEATURE = [{ do: 'branch', name: 'feature' }, { do: 'commit' }, { do: 'commit' }, { do: 'switch', name: 'main' }]

export const RUNS = [
  { id: 'forward', label: 'Fast-forward', commands: [...FEATURE, { do: 'merge', name: 'feature' }] },
  { id: 'merge', label: 'Merge', commands: [...FEATURE, { do: 'commit' }, { do: 'merge', name: 'feature' }] },
  {
    id: 'rebase',
    label: 'Rebase',
    commands: [
      ...FEATURE,
      { do: 'commit' },
      { do: 'switch', name: 'feature' },
      { do: 'rebase', name: 'main' },
      { do: 'switch', name: 'main' },
      { do: 'merge', name: 'feature' },
    ],
  },
  { id: 'own', label: 'Your own', commands: [] },
]

export function framesOf(commands) {
  const frames = [startState()]
  for (const command of commands) frames.push(run(frames.at(-1), command))
  return frames
}

const GIT = { commit: 'commit', branch: 'switch -c', switch: 'switch', merge: 'merge', rebase: 'rebase' }
export const commandText = (command) => (command ? `git ${[GIT[command.do], command.name].filter(Boolean).join(' ')}` : '')

// What the reader can do next in a run of their own. The figure has room for ten commits.
export const MAX_COMMITS = 10

export function choicesFor(state) {
  const other = state.head === 'main' ? 'feature' : 'main'
  const options = state.branches.feature
    ? [
        { label: `Commit on ${state.head}`, command: { do: 'commit' } },
        { label: `Switch to ${other}`, command: { do: 'switch', name: other } },
        { label: `Merge ${other}`, command: { do: 'merge', name: other } },
        { label: `Rebase onto ${other}`, command: { do: 'rebase', name: other } },
      ]
    : [
        { label: 'Commit on main', command: { do: 'commit' } },
        { label: 'New branch: feature', command: { do: 'branch', name: 'feature' } },
      ]
  return options.map((o) => ({ ...o, full: run(state, o.command).commits.length > MAX_COMMITS }))
}

// The names of the commits and branches that a step added or moved.
export function changesIn(before, after) {
  const added = after.commits.slice(before?.commits.length ?? after.commits.length).map((c) => c.name)
  const moved = Object.entries(after.branches)
    .filter(([name, id]) => before && before.branches[name] !== id)
    .map(([name, id]) => (before.branches[name] ? `${name}: ${nameOf(after, before.branches[name])} → ${nameOf(after, id)}` : `${name}: new, at ${nameOf(after, id)}`))
  return { added, moved }
}

// The drawing: one row per commit, oldest on top. Lane 0 is for commits made on
// main, lane 1 for feature, and commits left behind by a rebase move further out.
export function layout(state) {
  const rows = state.commits.map((c, row) => ({ ...c, row, lane: c.id in state.left ? 1 + state.left[c.id] : c.lane, left: c.id in state.left }))
  const at = new Map(rows.map((r) => [r.id, r]))
  const edges = rows.flatMap((child) =>
    child.parents.map((id, i) => {
      const parent = at.get(id)
      // The second parent of a merge is reached along its own lane, any other along the child's.
      return { key: `${child.id}-${id}`, child, parent, via: i === 1 ? parent.lane : child.lane, left: child.left }
    }),
  )
  return { rows, edges, lanes: Math.max(...rows.map((r) => r.lane)) + 1 }
}
