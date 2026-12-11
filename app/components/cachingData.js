// Deterministic data for the Caching topic (item 39). Three models, each a real
// simulation over a fixed script, so every drawing and readout is computed:
//   1. eviction: one request stream run under LRU, LFU and the optimal policy
//   2. writes: one key, one write, four ways of keeping the cache and origin in step
//   3. herd: a hot key expires while readers keep arriving

// ── 1. eviction policies ──────────────────────────────────────────────────────────
export const CAPACITY = 3

// Both streams are hand-authored, 12 requests each.
// recency: A is hot, B and C are warm, D and E are one-offs; E's arrival makes LRU
//   evict a key that is needed again two requests later.
// shift: A is hot early and then never returns, while B, C, D take over; a policy
//   that counts uses keeps A long after it stopped mattering.
export const STREAMS = {
  recency: { label: 'Recency backfires', keys: ['A', 'B', 'C', 'A', 'B', 'A', 'C', 'D', 'A', 'E', 'A', 'C'] },
  shift: { label: 'Popularity shifts', keys: ['A', 'A', 'A', 'A', 'B', 'C', 'D', 'B', 'C', 'D', 'B', 'C'] },
}

export const POLICIES = [
  { key: 'lru', label: 'LRU', name: 'least recently used' },
  { key: 'lfu', label: 'LFU', name: 'least frequently used' },
  { key: 'opt', label: 'Optimal', name: 'optimal, sees the future' },
]

// Position of the next request for `key` after index i, or Infinity if none.
function nextUse(stream, key, i) {
  for (let j = i + 1; j < stream.length; j += 1) if (stream[j] === key) return j
  return Infinity
}

// Each policy picks a victim from the entries; an entry is { key, last, count }.
// Ties always fall to the least recently used entry, so every run is deterministic.
const byOldest = (a, b) => a.last - b.last
const VICTIM = {
  lru: (entries) => [...entries].sort(byOldest)[0],
  lfu: (entries) => [...entries].sort((a, b) => a.count - b.count || byOldest(a, b))[0],
  // Belady's rule: evict the key whose next use is farthest away (never is farthest).
  opt: (entries, stream, i) => [...entries].sort((a, b) => nextUse(stream, b.key, i) - nextUse(stream, a.key, i) || byOldest(a, b))[0],
}

// How the figure lays the slots out, and the small label under each key.
const DISPLAY = {
  lru: (entries) => [...entries].sort((a, b) => b.last - a.last).map((e) => ({ key: e.key, detail: '' })),
  lfu: (entries) =>
    [...entries].sort((a, b) => b.count - a.count || b.last - a.last).map((e) => ({ key: e.key, detail: `used ${e.count}×` })),
  opt: (entries, stream, i) =>
    [...entries]
      .sort((a, b) => nextUse(stream, a.key, i) - nextUse(stream, b.key, i) || b.last - a.last)
      .map((e) => {
        const n = nextUse(stream, e.key, i)
        return { key: e.key, detail: n === Infinity ? 'not used again' : `next in ${n - i}` }
      }),
}

// Run one policy over one stream. states[0] is the empty start; states[k] is the
// state after request k - 1. A frequency count is forgotten when its key is evicted.
export function simulate(policy, stream, capacity = CAPACITY) {
  let entries = []
  let hits = 0
  let misses = 0
  const states = [{ step: 0, index: -1, key: null, event: 'start', evicted: null, slots: [], originFetch: false, hits: 0, misses: 0 }]
  stream.forEach((key, i) => {
    const found = entries.find((e) => e.key === key)
    let event
    let evicted = null
    if (found) {
      hits += 1
      found.last = i
      found.count += 1
      event = 'hit'
    } else {
      misses += 1
      if (entries.length >= capacity) {
        const victim = VICTIM[policy](entries, stream, i)
        evicted = victim.key
        entries = entries.filter((e) => e !== victim)
        event = 'miss-evict'
      } else {
        event = 'miss-fill'
      }
      entries.push({ key, last: i, count: 1 })
    }
    states.push({
      step: i + 1,
      index: i,
      key,
      event,
      evicted,
      slots: DISPLAY[policy](entries, stream, i),
      originFetch: !found, // in this model every miss, and only a miss, is one origin fetch
      hits,
      misses,
    })
  })
  return states
}

export const STREAM_LENGTH = 12

// Hit rate as a whole-number percentage, from a frame's counts.
export function hitRate(state) {
  const total = state.hits + state.misses
  return total === 0 ? 0 : Math.round((state.hits / total) * 100)
}

const REASON = {
  lru: (s) => `least recently used key ${s.evicted} leaves`,
  lfu: (s) => `least frequently used key ${s.evicted} leaves`,
  opt: (s) => `${s.evicted} leaves, the key needed furthest in the future`,
}

export function statusFor(state, policy) {
  switch (state.event) {
    case 'start':
      return 'Press Step to send the first request. The cache holds 3 keys; watch which requests reach the slow origin.'
    case 'hit':
      return `${state.key} is already here, no origin trip.`
    case 'miss-fill':
      return `${state.key} is not in the cache, fetched from origin.`
    case 'miss-evict':
      return `Cache full: ${REASON[policy](state)}, ${state.key} fetched from origin.`
    default:
      return ''
  }
}

// ── 2. writes and staleness ───────────────────────────────────────────────────────
// One key. The origin starts at version 1. Clients read it on every tick except
// WRITE_AT, where one client writes version 2. A cached copy lives TTL ticks.
export const WRITE_MODES = [
  { key: 'ttl', label: 'TTL only' },
  { key: 'invalidate', label: 'Invalidate on write' },
  { key: 'through', label: 'Write-through' },
  { key: 'back', label: 'Write-back' },
]
export const TTL = 6
export const WRITE_AT = 2
export const FLUSH_DELAY = 3 // write-back sends the write to the origin this many ticks later
export const CRASH_AT = 4
export const WRITE_TICKS = 9

export function writeTimeline(mode, crash = false) {
  let cache = null // { version, expiresAt }
  let origin = 1
  let pending = false
  let flushAt = null
  const c = { originReads: 0, originWrites: 0, staleReads: 0, lostWrites: 0 }
  const frames = []
  for (let t = 0; t < WRITE_TICKS; t += 1) {
    const notes = []
    let crashed = false
    if (crash && t === CRASH_AT) {
      crashed = true
      if (pending) {
        pending = false
        c.lostWrites += 1
        notes.push('The cache crashes with the write still unflushed: version 2 is lost.')
      } else {
        notes.push('The cache crashes and comes back empty.')
      }
      cache = null
    }
    if (pending && t === flushAt) {
      origin = cache.version
      c.originWrites += 1
      pending = false
      notes.push(`The cache flushes version ${origin} to the origin.`)
    }
    if (cache && !pending && t >= cache.expiresAt) {
      cache = null
      notes.push('The cached copy has expired.')
    }
    const action = t === WRITE_AT ? 'write' : 'read'
    let served = null
    let hit = false
    let stale = false
    if (action === 'read') {
      if (cache) {
        hit = true
        served = cache.version
        stale = served < origin
        if (stale) c.staleReads += 1
        notes.push(stale ? `Read: the cache answers version ${served}, but the origin holds version ${origin}. Stale.` : `Read: the cache answers version ${served}.`)
      } else {
        c.originReads += 1
        cache = { version: origin, expiresAt: t + TTL }
        served = origin
        notes.push(`Read: miss, version ${origin} fetched from the origin and cached until tick ${t + TTL}.`)
      }
    } else if (mode === 'ttl') {
      origin = 2
      c.originWrites += 1
      notes.push('Write: version 2 goes to the origin. The cache is not told.')
    } else if (mode === 'invalidate') {
      origin = 2
      c.originWrites += 1
      cache = null
      notes.push('Write: version 2 goes to the origin, and the cached copy is deleted.')
    } else if (mode === 'through') {
      origin = 2
      c.originWrites += 1
      cache = { version: 2, expiresAt: t + TTL }
      notes.push('Write: version 2 goes to the cache and the origin together; the write waits for both.')
    } else {
      cache = { version: 2, expiresAt: t + TTL }
      pending = true
      flushAt = t + FLUSH_DELAY
      notes.push(`Write: version 2 goes to the cache only; the origin will get it at tick ${flushAt}.`)
    }
    frames.push({ t, action, crashed, cache: cache ? { ...cache } : null, origin, pending, served, hit, stale, ...c, note: notes.join(' ') })
  }
  return frames
}

// ── 3. thundering herd ────────────────────────────────────────────────────────────
// A hot key expires at tick HERD.expiresAt. READERS arrive on every tick, and a
// fetch from the origin takes HERD.fetchTicks ticks, so every reader arriving in that
// window finds the cache empty. Without protection each one starts its own fetch.
// With coalescing (single flight), the first starts one fetch and the rest wait for it.
export const HERD = { readers: 4, fetchTicks: 2, expiresAt: 2, ticks: 6 }

export function herdTimeline(coalesce) {
  let fresh = true
  let fetchDone = null // tick at which the in-flight fetch finishes
  let originFetches = 0
  const frames = []
  for (let t = 0; t < HERD.ticks; t += 1) {
    if (t === HERD.expiresAt) fresh = false
    if (fetchDone !== null && t >= fetchDone) {
      fresh = true
      fetchDone = null
    }
    const readers = []
    for (let r = 0; r < HERD.readers; r += 1) {
      if (fresh) readers.push('hit')
      else if (coalesce && fetchDone !== null) readers.push('wait')
      else {
        originFetches += 1
        if (fetchDone === null) fetchDone = t + HERD.fetchTicks
        readers.push('fetch')
      }
    }
    frames.push({ t, readers, originFetches, fresh })
  }
  return frames
}
