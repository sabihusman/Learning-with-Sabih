// Deterministic engine for the Dijkstra topic: Dijkstra's algorithm on the shared
// weighted graph (graphData.js, untouched), driven by a real binary min-heap.
//
// The heap holds (distance, node) entries ordered by distance, ties by node name,
// so the run is deterministic and matches the alphabetical tie-break the figure has
// always used. It uses "lazy deletion", the common textbook form: when a relaxation
// lowers a node's distance, a new entry is pushed instead of editing the old one, and
// an entry popped for a node that is already finalized is stale and skipped.
// Each push and pop costs O(log heap size); with at most one push per edge
// relaxation, the whole run is O((V + E) log V).

import { EDGES, NODE_IDS } from './graphData'

// Weighted adjacency, neighbours in alphabetical order so relaxation is deterministic.
export const ADJ = (() => {
  const a = Object.fromEntries(NODE_IDS.map((id) => [id, []]))
  for (const { from, to, weight } of EDGES) {
    a[from].push({ to, w: weight })
    a[to].push({ to: from, w: weight })
  }
  NODE_IDS.forEach((id) => a[id].sort((x, y) => (x.to < y.to ? -1 : 1)))
  return a
})()

export const V = NODE_IDS.length
export const E = EDGES.length

const less = (x, y) => x.d < y.d || (x.d === y.d && x.node < y.node)

// Array-backed binary min-heap: children of i are 2i + 1 and 2i + 2.
export function heapPush(heap, entry) {
  const h = [...heap, entry]
  let i = h.length - 1
  while (i > 0) {
    const p = (i - 1) >> 1
    if (!less(h[i], h[p])) break
    ;[h[i], h[p]] = [h[p], h[i]]
    i = p
  }
  return h
}

export function heapPop(heap) {
  const top = heap[0]
  const h = [...heap]
  const lastEntry = h.pop()
  if (h.length) {
    h[0] = lastEntry
    let i = 0
    for (;;) {
      const l = 2 * i + 1
      const r = l + 1
      let m = i
      if (l < h.length && less(h[l], h[m])) m = l
      if (r < h.length && less(h[r], h[m])) m = r
      if (m === i) break
      ;[h[i], h[m]] = [h[m], h[i]]
      i = m
    }
  }
  return { top, heap: h }
}

export const fmt = (d) => (d === Infinity ? '∞' : String(d))

export function runDijkstra(source) {
  const dist = new Map(NODE_IDS.map((id) => [id, id === source ? 0 : Infinity]))
  const pred = new Map()
  const finalized = new Set()
  const order = [] // finalize order
  let heap = [{ d: 0, node: source }]
  let pushes = 1
  let pops = 0
  let stale = 0
  let peak = 1
  const frames = []
  const snap = (extra) =>
    frames.push({
      dist: new Map(dist),
      finalized: new Set(finalized),
      heap: [...heap],
      current: null,
      relaxEdge: null,
      relaxResult: null,
      popped: null,
      pushed: null,
      pushes,
      pops,
      stale,
      peak,
      ...extra,
    })
  snap({ note: `Source ${source} is 0, every other node is infinity. The queue starts with (0, ${source}).` })
  while (heap.length) {
    const r = heapPop(heap)
    heap = r.heap
    pops += 1
    const { d, node: u } = r.top
    if (finalized.has(u)) {
      stale += 1
      snap({ popped: r.top, staleEntry: true, note: `Pop (${d}, ${u}): ${u} is already finalized at ${dist.get(u)}, so this entry is stale. Skip it.` })
      continue
    }
    finalized.add(u)
    order.push(u)
    snap({ current: u, popped: r.top, note: `Pop (${d}, ${u}), the smallest entry: finalize ${u} at distance ${d}.` })
    for (const { to, w } of ADJ[u]) {
      if (finalized.has(to)) continue
      const nd = dist.get(u) + w
      const prev = dist.get(to)
      if (nd < prev) {
        dist.set(to, nd)
        pred.set(to, u)
        heap = heapPush(heap, { d: nd, node: to })
        pushes += 1
        peak = Math.max(peak, heap.length)
        snap({ current: u, relaxEdge: [u, to], relaxResult: 'updated', pushed: { d: nd, node: to }, note: `Relax ${u}-${to}: ${fmt(prev)} to ${nd}, cheaper through ${u}. Push (${nd}, ${to}).` })
      } else {
        snap({ current: u, relaxEdge: [u, to], relaxResult: 'nochange', note: `Relax ${u}-${to}: ${nd} is not cheaper, ${to} stays ${fmt(prev)}. Nothing pushed.` })
      }
    }
  }
  snap({ note: 'The queue is empty: every node is finalized. Click any node to trace its shortest path from the source.' })
  return { frames, dist, pred, order }
}

// Is a heap entry stale at this frame? (its node is finalized, or a cheaper entry exists)
export const isStale = (entry, frame) => frame.finalized.has(entry.node) || entry.d > frame.dist.get(entry.node)
