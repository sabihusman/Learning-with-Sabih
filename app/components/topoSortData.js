// Pure logic for the Topological Sort figure (no React, no DOM), so every number the
// page states can be checked directly (e2e/topological-sort-logic.spec.ts).
//
// Eight courses and their prerequisites form a directed graph: an edge from A to B
// means A must be taken before B. Kahn's algorithm counts each course's unmet
// prerequisites (its in-degree), keeps the courses with none in a ready queue, and
// repeatedly takes the front one, crossing off its outgoing edges. Nothing below is
// typed in per state: every frame is computed from COURSES and the edge list.

export const VIEWBOX = { width: 360, height: 290 }
export const BOX = { w: 104, h: 38 }

// Fixed layout, row by row. Positions are box centres in the viewBox above.
export const COURSES = [
  { id: 'prog', label: 'Programming', x: 100, y: 34 },
  { id: 'math', label: 'Discrete Math', x: 260, y: 34 },
  { id: 'arch', label: 'Architecture', x: 56, y: 110 },
  { id: 'ds', label: 'Data Structures', x: 180, y: 110 },
  { id: 'sys', label: 'Systems', x: 56, y: 186 },
  { id: 'db', label: 'Databases', x: 180, y: 186 },
  { id: 'algo', label: 'Algorithms', x: 304, y: 186 },
  { id: 'cap', label: 'Capstone', x: 180, y: 262 },
]

export const COURSE_IDS = COURSES.map((c) => c.id)
export const course = (id) => COURSES.find((c) => c.id === id)
export const label = (id) => course(id).label

// [from, to]: take `from` before `to`.
export const EDGES = [
  ['prog', 'arch'],
  ['prog', 'ds'],
  ['math', 'ds'],
  ['math', 'algo'],
  ['arch', 'sys'],
  ['ds', 'sys'],
  ['ds', 'db'],
  ['ds', 'algo'],
  ['sys', 'cap'],
  ['db', 'cap'],
  ['algo', 'cap'],
]

// The mistake the figure can switch on: Capstone listed as a prerequisite of Data
// Structures. It closes the cycle Data Structures -> Databases -> Capstone -> Data Structures.
export const CYCLE_EDGE = ['cap', 'ds']

export const edgesFor = (withCycle) => (withCycle ? [...EDGES, CYCLE_EDGE] : EDGES)

function successors(edges) {
  const out = Object.fromEntries(COURSE_IDS.map((id) => [id, []]))
  for (const [a, b] of edges) out[a].push(b)
  return out
}

export function inDegrees(edges) {
  const deg = Object.fromEntries(COURSE_IDS.map((id) => [id, 0]))
  for (const [, b] of edges) deg[b] += 1
  return deg
}

// Kahn's algorithm, one frame per course taken. The ready set is a first-in, first-out
// queue: courses ready at the start join in COURSES order, and later ones join in the
// order their last prerequisite is crossed off. Frame 0 is the starting state.
export function kahnTrace(edges) {
  const succ = successors(edges)
  const indeg = inDegrees(edges)
  const ready = COURSE_IDS.filter((id) => indeg[id] === 0)
  const order = []
  const frames = [{ order: [], ready: [...ready], indeg: { ...indeg }, taken: null, freed: [] }]
  while (ready.length) {
    const node = ready.shift()
    order.push(node)
    const freed = []
    for (const nb of succ[node]) {
      indeg[nb] -= 1
      if (indeg[nb] === 0) {
        ready.push(nb)
        freed.push(nb)
      }
    }
    frames.push({ order: [...order], ready: [...ready], indeg: { ...indeg }, taken: node, freed })
  }
  return frames
}

export function kahnOrder(edges) {
  const frames = kahnTrace(edges)
  return frames[frames.length - 1].order
}

// Courses never output: each is still waiting on a prerequisite. Empty exactly when
// the graph has no cycle.
export function leftOver(edges) {
  const done = new Set(kahnOrder(edges))
  return COURSE_IDS.filter((id) => !done.has(id))
}

// True when every edge points forward in `order` and every course appears once.
export function isTopologicalOrder(order, edges) {
  if (order.length !== COURSE_IDS.length || new Set(order).size !== order.length) return false
  const pos = Object.fromEntries(order.map((id, i) => [id, i]))
  return edges.every(([a, b]) => pos[a] < pos[b])
}

// The number of valid orders, counted exactly by dynamic programming over the sets of
// courses already taken (2^8 = 256 sets).
export function countOrders(edges) {
  const n = COURSE_IDS.length
  const idx = Object.fromEntries(COURSE_IDS.map((id, i) => [id, i]))
  const preMask = new Array(n).fill(0)
  for (const [a, b] of edges) preMask[idx[b]] |= 1 << idx[a]
  const ways = new Array(1 << n).fill(0)
  ways[0] = 1
  for (let mask = 0; mask < 1 << n; mask += 1) {
    if (!ways[mask]) continue
    for (let i = 0; i < n; i += 1) {
      if (mask & (1 << i)) continue
      if ((preMask[i] & mask) !== preMask[i]) continue
      ways[mask | (1 << i)] += ways[mask]
    }
  }
  return ways[(1 << n) - 1]
}

// The depth-first alternative: run depth-first search from each course in COURSES
// order, following successors in edge-list order, and list the courses by finishing
// time, latest first (reverse postorder). Also reports whether an edge ever led back
// to a course still in progress, which is how depth-first search detects a cycle.
export function dfsOrder(edges) {
  const succ = successors(edges)
  const state = {}
  const finished = []
  let cycle = false
  const visit = (u) => {
    state[u] = 'active'
    for (const v of succ[u]) {
      if (state[v] === 'active') cycle = true
      else if (!state[v]) visit(v)
    }
    state[u] = 'done'
    finished.push(u)
  }
  for (const id of COURSE_IDS) if (!state[id]) visit(id)
  return { order: [...finished].reverse(), finished, cycle }
}
