// Union-Find (disjoint sets) on ten items, A to J. Each item has one parent pointer;
// a root points to itself and names its group. find follows pointers to the root;
// union finds both roots and points one at the other. Two optional improvements:
// union by rank (the shorter tree goes under the taller) and path compression (every
// item a find passes through is re-pointed straight at the root). Every frame below is
// computed from OPS; nothing is typed in per state.

export const N = 10
export const NAMES = 'ABCDEFGHIJ'.split('')

// A fixed list of operations: ['union', a, b] or ['find', a].
export const OPS = [
  ['union', 0, 1],
  ['union', 1, 2],
  ['union', 2, 3],
  ['union', 3, 4],
  ['union', 4, 5],
  ['union', 5, 6],
  ['union', 7, 8],
  ['union', 8, 9],
  ['union', 9, 6],
  ['find', 0],
  ['find', 1],
  ['find', 0],
  ['find', 7],
  ['find', 2],
]

export const opText = (op) => (op[0] === 'union' ? `union(${NAMES[op[1]]}, ${NAMES[op[2]]})` : `find(${NAMES[op[1]]})`)

export function initial() {
  return { parent: Array.from({ length: N }, (_, i) => i), rank: Array(N).fill(0), hops: 0, last: null }
}

// Follow parent pointers to the root, counting one hop per pointer followed.
function findRoot(s, x, compress) {
  const path = [x]
  let r = x
  while (s.parent[r] !== r) {
    r = s.parent[r]
    path.push(r)
  }
  if (compress) for (const p of path) s.parent[p] = r
  return { root: r, hops: path.length - 1, path }
}

// Apply one operation to a copy of the state.
export function apply(state, op, { byRank, compress }) {
  const s = { parent: [...state.parent], rank: [...state.rank], hops: state.hops, last: null }
  if (op[0] === 'find') {
    const f = findRoot(s, op[1], compress)
    s.hops += f.hops
    s.last = { op, hops: f.hops, root: f.root, path: f.path }
    return s
  }
  const a = findRoot(s, op[1], compress)
  const b = findRoot(s, op[2], compress)
  let child = a.root
  let parent = b.root
  if (child !== parent) {
    // plain union: the first item's root goes under the second's
    if (byRank && s.rank[child] > s.rank[parent]) [child, parent] = [parent, child]
    s.parent[child] = parent
    if (byRank && s.rank[child] === s.rank[parent]) s.rank[parent] += 1
  }
  const hops = a.hops + b.hops
  s.hops += hops
  s.last = { op, hops, child, parent, joined: child !== parent, path: [...a.path, ...b.path] }
  return s
}

// Every state from the start through the end of OPS.
export function frames(cfg) {
  const out = [initial()]
  for (const op of OPS) out.push(apply(out[out.length - 1], op, cfg))
  return out
}

export function depthOf(s, x) {
  let d = 0
  while (s.parent[x] !== x) {
    x = s.parent[x]
    d += 1
  }
  return d
}

export const tallest = (s) => Math.max(...s.parent.map((_, i) => depthOf(s, i)))
export const groups = (s) => s.parent.filter((p, i) => p === i).length

// Positions for drawing: each tree laid out with its leaves spread left to right and
// each parent centred over its children; depth gives the row.
export function layout(s) {
  const children = Array.from({ length: N }, () => [])
  s.parent.forEach((p, i) => {
    if (p !== i) children[p].push(i)
  })
  const pos = Array(N)
  let next = 0
  const place = (v, d) => {
    if (!children[v].length) {
      pos[v] = { x: next, d }
      next += 1
      return
    }
    for (const c of children[v]) place(c, d + 1)
    const xs = children[v].map((c) => pos[c].x)
    pos[v] = { x: (Math.min(...xs) + Math.max(...xs)) / 2, d }
  }
  s.parent.forEach((p, i) => {
    if (p === i) place(i, 0)
  })
  return pos
}
