// Deterministic engine for the A* Search topic: a small grid with walls, where each
// move to a neighbouring open cell (up, down, left or right) costs 1, except cells
// marked as mud, which cost MUD to enter.
//
// One search function runs three ways, set by the heuristic h(n), a guess at the
// cost still left from cell n to the goal:
//   - Dijkstra: h = 0, so the queue is ordered by g, the cost so far.
//   - A*: h = Manhattan distance |dr| + |dc|. Every move costs at least 1 and changes
//     h by exactly 1, so h is consistent. This search never reopens a closed cell, so
//     it needs that (admissible alone is not enough) for the first pop of the goal to
//     be the cheapest cost.
//   - Overestimate: h = 3 x Manhattan, which can guess too high, so the search
//     rushes toward the goal and may settle for a dearer path.
// The queue is ordered by f = g + h, ties by smaller h, then by cell number, so every
// run is the same. Lazy deletion: a popped entry for a closed cell is stale.

export const ROWS = 7
export const COLS = 10
export const MUD = 5

// '#' wall, '~' mud, 'S' start, 'G' goal, '.' open.
const MAP = [
  '....~~....',
  '....~~....',
  '....~~....',
  '.S..~~..G.',
  '....~~....',
  '....##....',
  '..........',
]

export const cellId = (r, c) => r * COLS + c
export const rowOf = (id) => Math.floor(id / COLS)
export const colOf = (id) => id % COLS
const find = (ch) => {
  const r = MAP.findIndex((line) => line.includes(ch))
  return cellId(r, MAP[r].indexOf(ch))
}
export const START = find('S')
export const GOAL = find('G')
export const isWall = (id) => MAP[rowOf(id)][colOf(id)] === '#'
export const isMud = (id) => MAP[rowOf(id)][colOf(id)] === '~'
export const stepCost = (id) => (isMud(id) ? MUD : 1)
export const manhattan = (id) => Math.abs(rowOf(id) - rowOf(GOAL)) + Math.abs(colOf(id) - colOf(GOAL))

export const MODES = {
  Dijkstra: { label: 'Dijkstra', h: () => 0, rule: 'h = 0' },
  'A*': { label: 'A*', h: manhattan, rule: 'h = Manhattan distance' },
  Overestimate: { label: 'Overestimate', h: (id) => 3 * manhattan(id), rule: 'h = 3 × Manhattan distance' },
}

function neighbours(id) {
  const r = rowOf(id)
  const c = colOf(id)
  const out = []
  for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
    const nr = r + dr
    const nc = c + dc
    if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue
    const n = cellId(nr, nc)
    if (!isWall(n)) out.push(n)
  }
  return out
}

const less = (x, y) => x.f < y.f || (x.f === y.f && (x.h < y.h || (x.h === y.h && x.id < y.id)))

function push(heap, e) {
  const h = [...heap, e]
  let i = h.length - 1
  while (i > 0) {
    const p = (i - 1) >> 1
    if (!less(h[i], h[p])) break
    ;[h[i], h[p]] = [h[p], h[i]]
    i = p
  }
  return h
}

function pop(heap) {
  const top = heap[0]
  const h = heap.slice(0, -1)
  if (h.length) {
    h[0] = heap.at(-1)
    let i = 0
    for (;;) {
      const l = 2 * i + 1
      let m = i
      if (l < h.length && less(h[l], h[m])) m = l
      if (l + 1 < h.length && less(h[l + 1], h[m])) m = l + 1
      if (m === i) break
      ;[h[i], h[m]] = [h[m], h[i]]
      i = m
    }
  }
  return { top, heap: h }
}

export function runSearch(mode) {
  const hOf = MODES[mode].h
  const g = new Map([[START, 0]])
  const pred = new Map()
  const closed = new Set()
  let heap = [{ id: START, g: 0, h: hOf(START), f: hOf(START) }]
  let pops = 0
  const frames = []
  const snap = (extra) => frames.push({ closed: new Set(closed), open: new Set(heap.map((e) => e.id)), g: new Map(g), current: null, pops, ...extra })
  snap({ note: `Start with only the start cell in the queue, g = 0, ${MODES[mode].rule}.` })
  let found = false
  while (heap.length) {
    const r = pop(heap)
    heap = r.heap
    const e = r.top
    if (closed.has(e.id)) continue
    pops += 1
    closed.add(e.id)
    if (e.id === GOAL) {
      found = true
      snap({ current: e.id, note: `Pop the goal with f = ${e.f}. Stop: the path found costs ${e.g}.` })
      break
    }
    for (const n of neighbours(e.id)) {
      if (closed.has(n)) continue
      const ng = e.g + stepCost(n)
      if (ng < (g.get(n) ?? Infinity)) {
        g.set(n, ng)
        pred.set(n, e.id)
        const hn = hOf(n)
        heap = push(heap, { id: n, g: ng, h: hn, f: ng + hn })
      }
    }
    snap({ current: e.id, note: `Expand the cell with the smallest f = g + h = ${e.g} + ${e.h} = ${e.f}, and queue its open neighbours.` })
  }
  const path = []
  if (found) for (let c = GOAL; c !== undefined; c = pred.get(c)) path.unshift(c)
  const cost = found ? g.get(GOAL) : Infinity
  return { frames, path, cost, expanded: closed.size }
}
