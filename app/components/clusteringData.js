// Clustering (k-means) on small fixed point sets. Every number the figure
// shows is computed here from the points shown, so the page, the figure and
// the tests cannot disagree.

export const POINTS = [
  [0, 0], [0, 2], [2, 0], [2, 2],
  [8, 8], [8, 10], [10, 8], [10, 10],
]
export const START = [[0, 0], [10, 10]]

// Three tight pairs. Starting both centroids in the left-hand pairs settles
// on a worse grouping than the best split, which is the local optimum lesson.
export const BAD_POINTS = [
  [0, 0], [0, 1], [3, 0], [3, 1], [8, 0], [8, 1],
]
export const BAD_START = [[0, 0], [3, 0]]

// Two rings, 8 points at radius 1 and 8 at radius 3.
export const RINGS = [1, 3].flatMap((r) =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    return [r * Math.cos(a), r * Math.sin(a)]
  }),
)
export const RING_START = [[-3, 0], [3, 0]]

const dist2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2

// Assign each point to its nearest centroid. Ties go to the first centroid,
// so the result is the same on every run.
export const assign = (points, centroids) =>
  points.map((p) => (dist2(p, centroids[0]) <= dist2(p, centroids[1]) ? 0 : 1))

// Move each centroid to the mean of its points. An empty cluster keeps its
// centroid, which is the rule this figure documents and follows.
export const update = (points, assignments, centroids) =>
  centroids.map((c, k) => {
    const mine = points.filter((_, i) => assignments[i] === k)
    if (mine.length === 0) return c
    return [
      mine.reduce((s, p) => s + p[0], 0) / mine.length,
      mine.reduce((s, p) => s + p[1], 0) / mine.length,
    ]
  })

export const inertia = (points, centroids, assignments) =>
  points.reduce((s, p, i) => s + dist2(p, centroids[assignments[i]]), 0)

// The half-steps a learner steps through: assign, update, assign again, and
// stop when an assignment repeats the one before it.
export const run = (points, start) => {
  const states = [{ centroids: start, assignments: null, phase: 'start' }]
  let centroids = start
  let previous = null
  for (let i = 0; i < 20; i += 1) {
    const assignments = assign(points, centroids)
    const settled = previous !== null && assignments.every((a, j) => a === previous[j])
    states.push({ centroids, assignments, phase: settled ? 'settled' : 'assign' })
    if (settled) break
    previous = assignments
    centroids = update(points, assignments, centroids)
    states.push({ centroids, assignments, phase: 'update' })
  }
  return states
}

export const stateInertia = (points, state) =>
  inertia(points, state.centroids, state.assignments ?? assign(points, state.centroids))

// Inertia of a named grouping, at that grouping's own means. Used for the
// comparisons the page makes: the best split of the bad-start points, and
// the inner and outer rings.
export const groupingInertia = (points, assignments) =>
  inertia(points, update(points, assignments, [[0, 0], [0, 0]]), assignments)

export const BEST_BAD = groupingInertia(BAD_POINTS, [0, 0, 0, 0, 1, 1])
export const RING_GROUPING = groupingInertia(
  RINGS,
  RINGS.map((_, i) => (i < 8 ? 0 : 1)),
)
