// Deterministic engine for the Minimum Spanning Trees topic: Kruskal's and Prim's
// algorithms on the shared weighted graph (graphData.js, untouched).
//
// Kruskal sorts every edge by weight (ties by edge name) and takes an edge only when
// its two ends are in different groups, checked with a small Union-Find (union by
// rank, path compression). Prim grows one tree from a start node, always taking the
// cheapest edge that leaves the tree, found with the binary min-heap from
// dijkstraData.js and lazy deletion: an entry whose far end is already in the tree is
// stale and skipped. Both stop once the tree has V - 1 edges.

import { EDGES, NODE_IDS } from './graphData'
import { heapPop, heapPush } from './dijkstraData'

export const V = NODE_IDS.length
export const E = EDGES.length

export const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`)

// Edges cheapest first, ties broken by name, so the run is the same every time.
export const SORTED = EDGES.map(({ from, to, weight }) => ({ key: edgeKey(from, to), a: from, b: to, w: weight })).sort(
  (x, y) => x.w - y.w || (x.key < y.key ? -1 : 1),
)

// Each node's edges, cheapest first, so Prim reads only the edges of the node it adds.
const INCIDENT = new Map(NODE_IDS.map((id) => [id, SORTED.filter((e) => e.a === id || e.b === id)]))

function makeUnionFind() {
  const parent = new Map(NODE_IDS.map((id) => [id, id]))
  const rank = new Map(NODE_IDS.map((id) => [id, 0]))
  const find = (x) => {
    let root = x
    while (parent.get(root) !== root) root = parent.get(root)
    while (parent.get(x) !== root) {
      const next = parent.get(x)
      parent.set(x, root)
      x = next
    }
    return root
  }
  const union = (x, y) => {
    let rx = find(x)
    let ry = find(y)
    if (rank.get(rx) < rank.get(ry)) [rx, ry] = [ry, rx]
    parent.set(ry, rx)
    if (rank.get(rx) === rank.get(ry)) rank.set(rx, rank.get(rx) + 1)
  }
  return { find, union }
}

export function runKruskal() {
  const uf = makeUnionFind()
  const taken = []
  const rejected = []
  let groups = V
  let total = 0
  const frames = []
  const snap = (extra) =>
    frames.push({ taken: [...taken], rejected: [...rejected], groups, total, current: null, examined: taken.length + rejected.length, ...extra })
  snap({ note: `All ${E} edges sorted cheapest first. Every node starts in its own group: ${V} groups.` })
  for (const e of SORTED) {
    if (taken.length === V - 1) break
    const ra = uf.find(e.a)
    const rb = uf.find(e.b)
    if (ra === rb) {
      rejected.push(e.key)
      snap({ current: e.key, result: 'rejected', note: `${e.key} (${e.w}): ${e.a} and ${e.b} are already in one group, so this edge would close a cycle. Skip it.` })
    } else {
      uf.union(e.a, e.b)
      taken.push(e.key)
      groups -= 1
      total += e.w
      snap({ current: e.key, result: 'taken', note: `${e.key} (${e.w}): ${e.a} and ${e.b} are in different groups. Take it and merge them: ${groups} group${groups === 1 ? '' : 's'} left.` })
    }
  }
  snap({ note: `${V - 1} edges connect all ${V} nodes, total weight ${total}. The other ${E - taken.length - rejected.length} edges are never examined.` })
  return { frames, taken, total }
}

export function runPrim(start = 'A') {
  const inTree = new Set([start])
  const order = [start]
  const taken = []
  let total = 0
  let heap = []
  let pushes = 0
  let pops = 0
  let stale = 0
  const pushFrom = (u) => {
    for (const e of INCIDENT.get(u)) {
      const to = e.a === u ? e.b : e.a
      if (inTree.has(to)) continue
      heap = heapPush(heap, { d: e.w, node: e.key, to })
      pushes += 1
    }
  }
  const frames = []
  const snap = (extra) =>
    frames.push({ inTree: new Set(inTree), taken: [...taken], heap: [...heap], total, pushes, pops, stale, current: null, ...extra })
  pushFrom(start)
  snap({ note: `The tree starts as ${start} alone. Every edge leaving ${start} goes into the queue.` })
  while (inTree.size < V && heap.length) {
    const r = heapPop(heap)
    heap = r.heap
    pops += 1
    const { d: w, node: key, to } = r.top
    if (inTree.has(to)) {
      stale += 1
      snap({ current: key, result: 'stale', note: `Pop ${key} (${w}): both ends are already in the tree, so this entry is stale. Skip it.` })
      continue
    }
    inTree.add(to)
    order.push(to)
    taken.push(key)
    total += w
    pushFrom(to)
    snap({ current: key, result: 'taken', added: to, note: `Pop ${key} (${w}), the cheapest edge leaving the tree: take it and add ${to}. Push the edges leaving ${to}.` })
  }
  snap({ note: `All ${V} nodes are in the tree: ${V - 1} edges, total weight ${total}.` })
  return { frames, taken, total, order }
}

// The queue in cheapest-first order for display, with stale entries flagged.
export const queueView = (frame) =>
  [...frame.heap]
    .sort((x, y) => x.d - y.d || (x.node < y.node ? -1 : 1))
    .map((e) => ({ ...e, stale: frame.inTree.has(e.to) }))
