// Raft's core rules on five servers (Ongaro and Ousterhout, 2014, sections 5.1 to 5.4),
// as pure functions: one vote per term, the up-to-date log check, commit by counting
// copies of an entry from the leader's own term. The three runs only say what happens
// (a crash, a split, a write); who wins and what commits is worked out here.

export const SERVER_IDS = ['S1', 'S2', 'S3', 'S4', 'S5']

export const majorityOf = (n) => Math.floor(n / 2) + 1
export const toleratedBy = (n) => n - majorityOf(n)

export const MAJORITY = majorityOf(SERVER_IDS.length)

const newServer = () => ({ up: true, role: 'follower', term: 0, votedFor: null, log: [], commit: 0, stored: {} })

export function initialCluster() {
  return {
    servers: Object.fromEntries(SERVER_IDS.map((id) => [id, newServer()])),
    side: null, // when split, the servers on the first side
    confirmed: [], // values a client was told are safe
    waiting: [], // values sent by a client and not confirmed
  }
}

const clone = (c) => structuredClone(c)

const sameSide = (c, a, b) => !c.side || c.side.includes(a) === c.side.includes(b)
const reaches = (c, a, b) => c.servers[a].up && c.servers[b].up && sameSide(c, a, b)
export const peersOf = (c, id) => SERVER_IDS.filter((other) => other !== id && reaches(c, id, other))

const lastTerm = (log) => log.at(-1)?.term ?? 0

// Section 5.4.1: the later last term wins; with equal terms, the longer log wins.
export function atLeastAsUpToDate(candidateLog, voterLog) {
  const a = lastTerm(candidateLog)
  const b = lastTerm(voterLog)
  return a === b ? candidateLog.length >= voterLog.length : a > b
}

// Section 5.1: any server that sees a higher term adopts it and becomes a follower.
function adoptTerm(server, term) {
  if (term <= server.term) return
  server.term = term
  server.votedFor = null
  server.role = 'follower'
}

function askForVote(candidateId, candidate, voter) {
  if (candidate.term < voter.term) return 'newer term'
  adoptTerm(voter, candidate.term)
  if (voter.votedFor && voter.votedFor !== candidateId) return 'already voted'
  if (!atLeastAsUpToDate(candidate.log, voter.log)) return 'newer log'
  voter.votedFor = candidateId
  return 'yes'
}

export function campaign(cluster, id) {
  const c = clone(cluster)
  const me = c.servers[id]
  me.term += 1
  me.role = 'candidate'
  me.votedFor = id
  const answers = { [id]: 'yes' }
  for (const peer of peersOf(c, id)) {
    answers[peer] = askForVote(id, me, c.servers[peer])
  }
  const votes = Object.values(answers).filter((a) => a === 'yes').length
  const won = votes >= MAJORITY
  if (won) {
    me.role = 'leader'
    me.stored = {}
  }
  return { cluster: c, result: { kind: 'campaign', id, term: me.term, answers, votes, won } }
}

// Section 5.3: a follower keeps what matches, drops everything from the first conflict on,
// and appends what is missing. Returns the values it dropped.
function copyLog(leader, follower) {
  const conflict = follower.log.findIndex((e, i) => i < leader.log.length && e.term !== leader.log[i].term)
  const dropped = conflict === -1 ? [] : follower.log.splice(conflict).map((e) => e.value)
  follower.log.push(...structuredClone(leader.log.slice(follower.log.length)))
  return dropped
}

const copiesOf = (leader, index) => 1 + Object.values(leader.stored).filter((n) => n >= index).length

// Section 5.4.2: only an entry from the leader's own term commits by counting copies;
// everything before it in the log then commits with it.
function advanceCommit(leader) {
  for (let n = leader.log.length; n > leader.commit; n--) {
    if (leader.log[n - 1].term === leader.term && copiesOf(leader, n) >= MAJORITY) {
      leader.commit = n
      return
    }
  }
}

// One round of messages from a leader. `only` limits it to the servers the messages reach in time.
export function sendRound(cluster, id, only = null) {
  const c = clone(cluster)
  const me = c.servers[id]
  const term = me.term
  const dropped = {}
  const reached = []
  const refusedBy = []
  for (const peer of peersOf(c, id)) {
    if (only && !only.includes(peer)) continue
    const other = c.servers[peer]
    if (term < other.term) {
      refusedBy.push(peer)
      adoptTerm(me, other.term)
      continue
    }
    adoptTerm(other, term)
    other.role = 'follower'
    const gone = copyLog(me, other)
    if (gone.length) dropped[peer] = gone
    other.commit = Math.max(other.commit, Math.min(me.commit, me.log.length))
    me.stored[peer] = me.log.length
    reached.push(peer)
  }
  if (me.role === 'leader') advanceCommit(me)
  const committed = me.log.slice(0, me.commit).map((e) => e.value)
  c.confirmed = [...new Set([...c.confirmed, ...committed])]
  c.waiting = c.waiting.filter((v) => !c.confirmed.includes(v))
  return {
    cluster: c,
    result: { kind: 'round', id, reached, refusedBy, dropped, copies: copiesOf(me, me.log.length), steppedDown: me.role !== 'leader' },
  }
}

export function write(cluster, id, value, only = null) {
  const c = clone(cluster)
  c.servers[id].log.push({ term: c.servers[id].term, value })
  c.waiting.push(value)
  const { cluster: after, result } = sendRound(c, id, only)
  return { cluster: after, result: { ...result, kind: 'write', value, confirmed: after.confirmed.includes(value) } }
}

export function crash(cluster, ids) {
  const c = clone(cluster)
  for (const id of ids) c.servers[id].up = false
  return { cluster: c, result: { kind: 'crash', ids } }
}

// The term, the vote and the log are on disk; the role and what is known to be committed are not.
export function restart(cluster, id) {
  const c = clone(cluster)
  Object.assign(c.servers[id], { up: true, role: 'follower', commit: 0, stored: {} })
  return { cluster: c, result: { kind: 'restart', id } }
}

export const split = (cluster, side) => ({ cluster: { ...clone(cluster), side }, result: { kind: 'split', side } })
export const heal = (cluster) => ({ cluster: { ...clone(cluster), side: null }, result: { kind: 'heal' } })

export const leadersOf = (c) => SERVER_IDS.filter((id) => c.servers[id].up && c.servers[id].role === 'leader')

// Confirmed values no longer stored on a majority of the disks (a crashed server keeps its
// log). While a majority holds a value, only a server that has it can win an election.
export function lostWrites(c) {
  const copies = (value) => SERVER_IDS.filter((id) => c.servers[id].log.some((e) => e.value === value)).length
  return c.confirmed.filter((value) => copies(value) < MAJORITY)
}

// ── The three runs ────────────────────────────────────────────────────────────────
const elect = (id) => (c) => campaign(c, id)
const put = (id, value, only) => (c) => write(c, id, value, only)
const beat = (id) => (c) => sendRound(c, id)

// S1 leads and x = 1 is confirmed, and every server knows it.
const READY = [elect('S1'), put('S1', 'x=1'), beat('S1')]

export const RUNS = [
  {
    id: 'crash',
    label: 'Leader crashes',
    before: [],
    start: 'Five servers, no leader yet. Every server is a follower in term 0.',
    actions: [
      elect('S1'),
      put('S1', 'x=1'),
      put('S1', 'x=2', ['S2', 'S3']),
      (c) => crash(c, ['S1']),
      elect('S5'),
      elect('S2'),
      put('S2', 'x=3'),
      (c) => restart(c, 'S1'),
      beat('S2'),
    ],
  },
  {
    id: 'split',
    label: 'Network splits',
    before: READY,
    start: 'S1 leads in term 1, and all five servers hold x=1.',
    actions: [
      (c) => split(c, ['S1', 'S2']),
      put('S1', 'x=2'),
      elect('S3'),
      put('S3', 'x=3'),
      heal,
      beat('S1'),
      beat('S3'),
    ],
  },
  {
    id: 'few',
    label: 'Too few servers',
    before: READY,
    start: 'S1 leads in term 1, and all five servers hold x=1.',
    actions: [
      (c) => crash(c, ['S4', 'S5']),
      put('S1', 'x=2'),
      (c) => crash(c, ['S3']),
      put('S1', 'x=3'),
      (c) => restart(c, 'S3'),
      beat('S1'),
    ],
  },
]

// Do the logs of all the servers that are up hold the same entries?
export function logsMatch(c) {
  const logs = SERVER_IDS.filter((id) => c.servers[id].up).map((id) => JSON.stringify(c.servers[id].log))
  return new Set(logs).size === 1
}

const N = SERVER_IDS.length
const list = (ids) => (ids.length < 3 ? ids.join(' and ') : `${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}`)

const NOTES = {
  campaign: ({ id, term, votes, won }) =>
    `${id} hears from no leader, starts term ${term} and asks for votes. It gets ${votes} of ${N}, counting its own: ${won ? 'a majority, so it leads.' : 'no majority, so it does not lead.'}`,
  write: ({ id, value, copies, confirmed }) =>
    `A client sends ${value} to ${id}. ${copies} of ${N} servers store it: ${confirmed ? 'a majority, so the client is told it is safe.' : 'no majority, so the client gets no confirmation.'}`,
  crash: ({ ids }) => `${list(ids)} ${ids.length > 1 ? 'crash' : 'crashes'}.`,
  restart: ({ id }) => `${id} restarts as a follower with its stored log.`,
  split: ({ side }) => `The network splits. ${list(side)} can no longer reach ${list(SERVER_IDS.filter((s) => !side.includes(s)))}.`,
  heal: () => 'The network heals. Every server can reach every other again.',
  round: roundNote,
}

function roundNote({ id, refusedBy, dropped, steppedDown }, before, after) {
  if (steppedDown) return `${id} still acts as leader and sends its log. ${list(refusedBy)} refuse it because their term is newer, so ${id} steps down.`
  const parts = [`${id} sends its log to the others.`]
  const removed = Object.entries(dropped)
  if (removed.length) parts.push(`${list(removed.map(([s]) => s))} drop ${[...new Set(removed.flatMap(([, v]) => v))].join(', ')} and take ${id}'s entries instead.`)
  const news = after.confirmed.filter((v) => !before.confirmed.includes(v))
  if (news.length) parts.push(`${news.join(' and ')} now has a majority, so the client is told it is safe.`)
  const allUp = SERVER_IDS.every((s) => after.servers[s].up)
  if (logsMatch(after)) parts.push(allUp ? 'Every log now matches.' : 'The logs of all the running servers now match.')
  return parts.join(' ')
}

const applyAll = (cluster, actions) => actions.reduce((c, act) => act(c).cluster, cluster)

export function framesOf(run) {
  const frames = [{ cluster: applyAll(initialCluster(), run.before), result: { kind: 'start' }, note: run.start }]
  for (const act of run.actions) {
    const before = frames.at(-1).cluster
    const { cluster, result } = act(before)
    frames.push({ cluster, result, note: NOTES[result.kind](result, before, cluster) })
  }
  return frames
}
