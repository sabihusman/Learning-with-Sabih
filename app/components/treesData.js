// Decision trees and random forests on two measurements and two classes. The
// training points and the new points are fixed data, generated once from a seeded
// generator and written out here so that every render and test sees the same points.

const parse = (s) =>
  s
    .trim()
    .split(/\s+/)
    .map((t) => t.split(',').map(Number))

// x, y, class (1 or 0)
export const TRAIN = parse(
  '5.1,7.4,1 0,8.2,1 9.9,7.5,1 8.6,2.5,1 8.5,8.4,0 0.3,6.6,1 6.9,0.8,0 2.7,6.5,1 5.6,2.6,0 ' +
  '7.4,6.3,0 1,4.3,1 0.7,4.8,1 6.5,8.4,1 4,4.4,1 8.4,1.8,0 8.7,7.3,0 6,1.8,0 8,9.4,1 1.6,7.7,0 ' +
  '6.9,5.1,1 0.4,7.1,1 7.2,0.2,0 2.6,7.6,1 2.8,4.2,0 4.4,4.2,1 6.8,6.9,0 9.5,6.5,0 5.7,6.6,1 ' +
  '7.4,1.5,0 9.8,4,0 3.6,8.8,1 3,6.1,1 3.3,5.1,1 1.1,8.6,1 6.4,2.9,0 7.2,2.6,0 1.3,0.1,0 1,9.8,1 ' +
  '9,2.4,0 5.5,4.3,0 4.2,7.9,1 9.5,5.1,0 6.5,9,1 0.1,4.7,1 6.2,4.6,1 6.1,7.9,0 6.8,3.3,0 4.7,3.5,0 ' +
  '9.2,9.9,1 4.4,7.2,1 2.4,4.9,0 8.2,4.3,0 3.5,5.7,1 9.5,9.9,1 0.1,9.2,1 5.1,9,1 8.8,9.5,1 ' +
  '0.7,7.8,1 3.9,7.2,0 3.5,1.7,0 ',
)

export const TEST = parse(
  '2,6.1,1 7.2,0.7,1 1.5,0.7,0 1.3,3.9,0 2.4,7.7,1 3.8,3.2,0 2.9,5.1,1 2.4,8.5,1 4.4,3.6,0 1.9,2,0 ' +
  '8.2,0.2,0 9.4,2,0 0.2,5.4,1 2.9,7.6,1 4.3,6.6,1 8.4,4.7,0 1.7,1.3,0 3.1,7.1,1 7.9,3.6,0 ' +
  '7.8,5.4,0 6.8,3.2,1 6.8,1.2,0 6.5,2.8,0 4.7,2.3,1 8.5,2.4,0 2.3,8.8,1 9.5,1.4,0 3.6,9.7,1 ' +
  '2.8,0.7,0 0.7,7.6,1 7.1,9,1 0.3,3,0 6,6.3,1 5.3,6.6,1 9.6,3.2,0 2,8.1,1 9.3,5.7,0 9,3.9,0 ' +
  '7.3,2.1,0 1.3,7.2,1 2.4,0.7,0 6.4,5.4,0 6.7,7.7,1 0.8,3.1,1 9.4,4,0 7.1,6.8,1 3,1.2,0 2.7,2.1,0 ' +
  '5.6,2.4,0 9,7.8,0 4.8,7.4,1 6.9,8.7,1 3.1,5.1,0 9,1.9,0 3.6,0.6,0 0,9.8,1 2.3,2.1,0 3.5,4.4,1 ' +
  '3.6,6.8,0 8,9.5,1 9.9,7.1,1 7.6,8.5,1 5.3,0,0 6.2,5.2,1 1.2,3.3,0 9.6,2.9,1 2.5,5.4,1 4.6,9.4,1 ' +
  '9.4,7.9,0 4.3,6.3,1 2.5,3,0 2.2,8.3,1 6.2,6.7,1 4.1,5.7,1 8.3,8.7,1 8.5,5.9,1 7.9,9.9,1 ' +
  '1.4,2.6,0 6.3,5.6,0 7.8,5.2,0 3.5,8.1,1 5.6,7.6,1 3.5,9.8,0 8,4.2,0 4.4,9.8,1 1.7,2.2,0 ' +
  '0.1,2.2,0 5.4,7,1 5.9,1.9,0 3.6,1.6,0 5.4,6.2,1 4.5,9.7,1 6.4,8.5,0 8.7,5.4,0 0.3,4.9,1 ' +
  '2.2,4.3,0 3.8,6.8,1 1.1,8.1,1 8,6.4,0 8.9,4.5,0 6.3,7,0 4,2,0 8,2.8,0 5.8,7.6,1 8.9,5.7,1 ' +
  '8.4,9.1,1 3.7,9,1 3,4.8,1 8.3,7.2,0 8.5,4.4,0 4.9,0.4,0 9,1.3,0 0.7,0.6,0 2.5,3.1,0 8.8,8,1 ' +
  '5.8,3.8,0 3.8,6.6,1 3.4,8,1 9.5,4.6,0 8.4,1,0 7.9,1.2,0 5.5,3.2,0 4.8,5.4,1 4.1,2.8,0 6,5.5,0 ' +
  '0.4,3.6,0 6.5,5.7,0 0.5,1.3,1 8.8,9.2,1 8.2,5.2,0 7,7.8,1 6.4,8.7,1 9.4,6.8,1 1.2,0.4,0 1,8.7,1 ' +
  '5.8,9.1,0 6.7,5.6,0 5.2,1.8,0 2.6,3.8,0 2.3,8.7,1 9.2,2.8,0 9.4,4.9,0 7.5,4,0 4.5,9.3,0 ' +
  '9.9,9.2,1 8.3,4.2,0 2.6,1,1 6.8,7.3,1 8.3,5.7,0 4.2,8,1 5.9,4.6,0 1.7,1.8,0 0.9,9,1 5.2,6.3,1 ' +
  '0.9,2.1,1 2,8.9,1 2.6,5.5,1 8.4,0.4,0 9.7,3.8,0 3.1,4.1,0 2,0.6,0 6.2,2.9,0 8.2,8.3,0 6.9,9.4,1 ' +
  '4.4,7,1 3.4,8.8,1 8.3,9,1 8.5,4.1,1 3.5,7.9,1 9.9,3.5,0 2.3,5.4,1 8.6,6.7,0 3.7,9,1 8.2,0.7,1 ' +
  '0.4,8.1,1 1.3,6.5,1 0.9,0,0 1.4,0.3,0 8.9,5.8,0 7.8,7.2,0 6,3.3,0 2.9,8.3,1 9.6,3.6,0 9.8,9.9,0 ' +
  '7.6,4.4,0 4.6,9.3,1 7.6,8.1,0 4.7,3.6,0 8.5,3.7,0 9.9,8.7,1 8.4,6.9,0 5.3,8.7,1 5.8,6.8,1 ' +
  '9,8.4,0 2.9,5.4,1 5.6,4.2,0 7.4,6.2,1 9.4,0.8,0 2.5,3.3,0 2.1,1,0 2.3,6.7,1 2.2,0.9,0 6,5.6,1 ' +
  '7.9,4.8,0 2.7,5.6,1 2.6,0.1,0 2.3,4.8,0 0.8,3.8,0 3.2,5.9,1 4.7,5.9,1 6,6,1 7.3,0.4,0 1.1,5.5,1 ' +
  '2.1,8.9,1 8.9,7.8,0 8.2,4.8,0 4.2,0.8,0 6.9,8.4,1 0.7,5,1 3.7,3,0 8.8,1.7,0 4.6,1.5,1 8.8,0.3,0 ' +
  '3.2,7.1,0 5,2.9,0 9.3,2.3,0 8.2,5.7,0 5.4,7.5,1 5.1,3.1,0 0.3,2.1,0 9.4,7.9,1 5.9,7.2,1 ' +
  '1.2,2.6,0 1.6,4.2,1 7,4.7,0 7.6,0.6,0 8.1,5.6,1 9.5,6.1,0 3.7,8.4,1 4.3,9.9,1 9.9,0.4,0 ' +
  '5.9,5.9,1 7.5,0.7,0 7,8.8,1 7.1,9.4,1 5.3,3.5,0 8.5,6.1,1 4.2,3.3,0 7.8,6.8,0 7.7,1.2,0 ' +
  '7.1,1.5,0 5.3,5.6,1 9.7,2.5,0 8.1,0.9,0 6.3,8.9,1 7.7,7.4,0 3.5,8.5,1 4.2,4.2,1 0.5,9.7,1 ' +
  '4.7,3,1 9.6,9.6,1 8.3,4,0 5.7,1,0 5.7,8.8,0 0.6,1.1,0 6,1,0 1.6,9.2,1 6.6,8.8,1 1.3,2.2,0 ' +
  '7.7,9,1 8.3,1.6,0 2.4,5.4,1 0.6,1.4,0 6.7,2.1,0 7.9,9.7,1 3.4,7.5,1 1.6,0.8,0 1.5,7.1,1 ' +
  '5.8,5.6,1 6.7,0.9,0 5.5,8.8,1 7.8,1.9,0 6.8,2.8,0 1.9,6.7,1 10,4.4,0 1.5,2.5,0 6.9,2.5,0 ' +
  '1.4,2.2,0 6.3,7.1,1 3,3.5,0 5.9,0.6,0 10,5.5,0 9.2,5.1,0 4.4,0.3,0 1.7,8.9,1 3.7,8.5,1 2.1,6.8,1 ' +
  '4.5,8.7,0 0.2,6,1 3.8,0.7,0 2.6,1.3,0 2.5,7.2,1 4.2,8.4,1 5.7,1.3,1 4.8,1.5,0 2.1,8.9,1 2,7.5,1 ' +
  '9,2.9,0 5.6,9.3,1 9.1,3,0 5.9,2.3,1 3.5,4,0 4.3,0,0 6.5,2.4,0 9.2,3.1,0 1.3,9.1,1 1.4,7.8,1 ' +
  '6.1,8.8,1 9.7,1,0 3.6,6.5,1 0.2,0.7,0 9.3,3.1,0 8.3,2,0 7.1,5.7,0 2.1,2.6,0 5,2.1,0 3.8,6.8,0 ' +
  '9.8,9.2,1 6.6,2.8,0 7.1,2.3,0 8.6,9.9,1 2.3,0.8,0 10,5.5,0 0.5,2.1,0 5.2,8.9,1 5.9,9.5,1 3,8.5,1 ' +
  '1,0.1,0 6.3,6.6,1 4.9,2.8,0 6.7,8.5,1 2.2,5.3,0 2.9,7.2,1 3.8,7.3,1 8.2,6.9,0 9.6,8.4,1 7,5.9,0 ' +
  '4.4,6.5,1 5,6.2,1 5.5,6.4,0 9.2,6.5,0 4.4,2.7,0 2.9,9.4,1 7.9,1.6,1 6.9,4,0 9.1,2.5,0 3.5,7.8,1 ' +
  '3.2,9.2,1 6.4,7.6,1 7.9,1.1,0 9.5,4.7,0 5.6,5.2,1 0.2,0,0 1.5,9.2,1 5.2,6.4,1 9.7,4.5,1 ' +
  '8.3,5.2,0 6.8,6.6,0 9,0.5,0 9.9,0.3,0 0.8,2.1,0 6.8,4.6,0 2.4,8.8,1 1,6,1 4.7,6.5,1 5.6,4.4,0 ' +
  '1.8,9.8,0 8.2,5.4,0 5,5.7,1 4.5,1.2,0 3.2,3.2,0 7.1,3.1,0 9.7,1,0 9.3,9.3,1 6.9,5.8,0 7.6,5.8,1 ' +
  '3,7,1 3.5,7.3,1 9.9,0.1,0 8.9,6.4,0 6.6,9,1 0.8,2.3,1 2.6,4.6,0 1.2,1,0 2.5,8.2,0 2.8,7.2,1 ' +
  '5.9,4.6,1 9.5,1.4,1 1.8,2,0 7,2.1,0 ',
)

export const FOREST_SIZES = [1, 5, 10, 25, 50]
export const FOREST_SEED = 13
export const FULL_DEPTH = 20

// A small seeded generator (mulberry32), so a forest is the same on every run.
export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ones = (P) => P.filter((p) => p[2] === 1).length

// Gini impurity for two classes: 2p(1 - p), where p is the share in class 1.
export function gini(P) {
  if (!P.length) return 0
  const p = ones(P) / P.length
  return 2 * p * (1 - p)
}

// The split, on one feature at a threshold halfway between two neighbouring values,
// with the lowest impurity weighted by the size of each side.
export function bestSplit(P, feats = [0, 1]) {
  let best = null
  for (const f of feats) {
    const vs = [...new Set(P.map((p) => p[f]))].sort((a, b) => a - b)
    for (let i = 0; i < vs.length - 1; i += 1) {
      const t = (vs[i] + vs[i + 1]) / 2
      const L = P.filter((p) => p[f] <= t)
      const R = P.filter((p) => p[f] > t)
      const g = (L.length * gini(L) + R.length * gini(R)) / P.length
      if (!best || g < best.g - 1e-12) best = { f, t, g }
    }
  }
  return best
}

function majority(P) {
  const k = ones(P)
  if (2 * k > P.length) return 1
  if (2 * k < P.length) return 0
  return P.length ? P[0][2] : 0
}

// Grow a tree to at most `depth` levels. With `random`, each split considers one
// feature chosen at random, as a random forest does when there are two features.
export function grow(P, depth, random = null) {
  if (depth === 0 || gini(P) === 0) return { leaf: true, c: majority(P), n: P.length }
  let feats = [0, 1]
  if (random) feats = [random() < 0.5 ? 0 : 1]
  const s = bestSplit(P, feats)
  if (!s) return { leaf: true, c: majority(P), n: P.length }
  const L = P.filter((p) => p[s.f] <= s.t)
  const R = P.filter((p) => p[s.f] > s.t)
  return { f: s.f, t: s.t, n: P.length, l: grow(L, depth - 1, random), r: grow(R, depth - 1, random) }
}

export const predict = (T, p) => (T.leaf ? T.c : predict(p[T.f] <= T.t ? T.l : T.r, p))
export const leaves = (T) => (T.leaf ? 1 : leaves(T.l) + leaves(T.r))
export const depthOf = (T) => (T.leaf ? 0 : 1 + Math.max(depthOf(T.l), depthOf(T.r)))
export const accuracy = (pred, P) => P.filter((p) => pred(p) === p[2]).length / P.length

// Bagging with random features: each tree grows fully on a bootstrap sample, the same
// number of points drawn from the training set with replacement.
export function forest(P, k, seed = FOREST_SEED) {
  const r = rng(seed)
  const trees = []
  for (let i = 0; i < k; i += 1) {
    const sample = P.map(() => P[Math.floor(r() * P.length)])
    trees.push(grow(sample, FULL_DEPTH, r))
  }
  return trees
}

// Majority vote; a tie goes to class 0.
export function vote(trees, p) {
  const k = trees.filter((t) => predict(t, p) === 1).length
  return 2 * k > trees.length ? 1 : 0
}

// How many distinct training points a bootstrap sample leaves out.
export function leftOut(P, seed = FOREST_SEED) {
  const r = rng(seed)
  const picked = new Set(P.map(() => Math.floor(r() * P.length)))
  return P.length - picked.size
}
