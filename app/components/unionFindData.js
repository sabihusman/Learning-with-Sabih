// Pure logic for the Union-Find figure (no React, no DOM), so every number the page
// states can be checked directly (e2e/union-find-logic.spec.ts).
//
// Twelve items, numbered 0 to 11, each with one parent pointer. A root points at
// itself. find(x) follows parents to the root; union(a, b) finds both roots and points
// one at the other. Two optional improvements:
//   - union by size: the root of the smaller tree points at the root of the larger
//     (on a tie, a's root points at b's root, the same as plain union);
//   - path compression: after a find, every item on the path points straight at the root.
// Every frame is computed by replaying UNIONS; nothing is typed in per state.

export const N = 12

// The fixed list of unions the figure applies, one per Step.
export const UNIONS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [5, 6],
  [7, 8],
  [6, 8],
  [10, 11],
  [0, 9],
  [5, 0],
]

export function initial() {
  return { parent: Array.from({ length: N }, (_, i) => i), size: new Array(N).fill(1) }
}

// Follow parents from x to the root. Returns the root, the path walked (x first, root
// last) and the number of pointer hops.
export function walk(parent, x) {
  const path = [x]
  while (parent[path[path.length - 1]] !== path[path.length - 1]) path.push(parent[path[path.length - 1]])
  return { root: path[path.length - 1], path, hops: path.length - 1 }
}

// find with optional path compression. Mutates state.parent when compressing and
// returns the items that were re-pointed.
function find(state, x, compress) {
  const { root, path, hops } = walk(state.parent, x)
  const repointed = []
  if (compress) {
    for (const v of path.slice(0, -1)) {
      if (state.parent[v] !== root) {
        state.parent[v] = root
        repointed.push(v)
      }
    }
  }
  return { root, hops, path, repointed }
}

export function union(state, a, b, { bySize = false, compress = false } = {}) {
  const fa = find(state, a, compress)
  const fb = find(state, b, compress)
  let child = fa.root
  let parent = fb.root
  if (fa.root !== fb.root) {
    if (bySize && state.size[fa.root] > state.size[fb.root]) {
      child = fb.root
      parent = fa.root
    }
    state.parent[child] = parent
    state.size[parent] += state.size[child]
  }
  return {
    a,
    b,
    hops: fa.hops + fb.hops,
    hopsA: fa.hops,
    hopsB: fb.hops,
    pathA: fa.path,
    pathB: fb.path,
    repointed: [...fa.repointed, ...fb.repointed],
    linked: fa.root === fb.root ? null : [child, parent],
  }
}

export function depth(parent, x) {
  return walk(parent, x).hops
}

// The tallest tree, measured as the most pointer hops from any item to its root.
export function tallest(parent) {
  return Math.max(...parent.map((_, i) => depth(parent, i)))
}

export function components(parent) {
  return parent.filter((p, i) => p === i).length
}

// Replay the first k unions. Frame 0 is the starting state.
export function trace(opts = {}) {
  const state = initial()
  const frames = [{ parent: [...state.parent], size: [...state.size], last: null }]
  for (const [a, b] of UNIONS) {
    const last = union(state, a, b, opts)
    frames.push({ parent: [...state.parent], size: [...state.size], last })
  }
  return frames
}

export const MODES = [
  { id: 'plain', bySize: false, compress: false },
  { id: 'size', bySize: true, compress: false },
  { id: 'compress', bySize: false, compress: true },
  { id: 'both', bySize: true, compress: true },
]

// Layout: each root's tree is drawn as a block, roots in item order, children sorted.
// Returns { x, y } per item in tree units (x in leaf slots, y in levels).
export function layout(parent) {
  const kids = Array.from({ length: N }, () => [])
  parent.forEach((p, i) => {
    if (p !== i) kids[p].push(i)
  })
  kids.forEach((k) => k.sort((m, n) => m - n))
  const pos = new Array(N)
  let next = 0
  const place = (v, d) => {
    if (!kids[v].length) {
      pos[v] = { x: next, y: d }
      next += 1
      return
    }
    for (const c of kids[v]) place(c, d + 1)
    const xs = kids[v].map((c) => pos[c].x)
    pos[v] = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: d }
  }
  parent.forEach((p, i) => {
    if (p === i) place(i, 0)
  })
  return { pos, width: next }
}
