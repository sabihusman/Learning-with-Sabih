// Deterministic data and simulation for the Heaps and Priority Queues topic
// (Algorithms and Data Structures).
//
// A max-heap over an array of 15 values, run in two phases by one stepper:
//
//   build - bottom-up heapify. Start at the last parent, Math.floor(n / 2) - 1,
//     sift it down, then walk backward to index 0. Every node below the start
//     index is already a trivially valid heap of one, which is why the walk can
//     begin halfway along.
//
//   sort - repeatedly swap the root with the last slot still inside the heap,
//     shrink the heap by one so that slot is locked, and sift the new root down.
//     The locked tail grows into a sorted array.
//
// There is no authored frame list anywhere in this file. Every frame, counter,
// and final array is produced by running the real algorithm and snapshotting it,
// so the readouts cannot drift from what the figure is actually doing.
//
// Index math is 0-indexed throughout: children of i are 2i+1 and 2i+2, parent of
// i is Math.floor((i - 1) / 2). Both views in the figure, the tree and the flat
// array, are drawn from the SAME snapshot, so a highlight lands on one value in
// two places at once.

export const HEAP_SIZE = 15

// One multiset of 15 distinct values, arranged three ways. Sharing the values
// across presets is deliberate: the swap counts differ only because the starting
// order differs, which is the whole comparison.
const SORTED_ASC = [12, 15, 18, 23, 27, 31, 38, 42, 47, 55, 60, 66, 71, 84, 91]

export const PRESETS = [
  { key: 'scrambled', label: 'Scrambled', values: [38, 91, 23, 60, 15, 71, 42, 12, 84, 27, 55, 18, 66, 31, 47] },
  { key: 'ascending', label: 'Ascending', values: [...SORTED_ASC] },
  { key: 'heapAlready', label: 'Descending', values: [...SORTED_ASC].reverse() },
]

// ── index math ──────────────────────────────────────────────────────────────────
export const leftOf = (i) => 2 * i + 1
export const rightOf = (i) => 2 * i + 2
export const parentOf = (i) => Math.floor((i - 1) / 2)

// Depth of index i in the tree, and its position within that depth.
export const depthOf = (i) => Math.floor(Math.log2(i + 1))
export const offsetInDepth = (i) => i + 1 - 2 ** depthOf(i)

// ── deterministic shuffle ───────────────────────────────────────────────────────
// The Shuffle button must not call Math.random: an unseeded shuffle would make
// the figure render differently on the server and the client, and would make the
// logic spec untestable. A counter drives a small LCG instead, so shuffle number
// N is always the same arrangement.
export function shuffledValues(seed) {
  const a = [...SORTED_ASC]
  let s = (seed * 2654435761 + 12345) >>> 0
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── the simulation ──────────────────────────────────────────────────────────────
//
// Returns { frames, stats }. Frame 0 is the untouched input. Every later frame is
// one comparison, one swap, one settle, or one phase marker, snapshotted as it
// happens. `heapSize` is how many slots are still inside the heap: indices at or
// above it are locked and sorted.
export function buildFrames(values) {
  const a = [...values]
  const n = a.length
  const frames = []
  const ctx = { comparisons: 0, swaps: 0, heapSize: n }

  const push = (partial) => {
    frames.push({
      arr: [...a],
      heapSize: ctx.heapSize,
      compare: null,
      swap: null,
      focus: null,
      comparisons: ctx.comparisons,
      swaps: ctx.swaps,
      ...partial,
    })
  }

  push({ phase: 'build', note: 'Press Step or Play to heapify from the bottom up' })

  function siftDown(start, size, phase) {
    let i = start
    for (;;) {
      const l = leftOf(i)
      const r = rightOf(i)
      if (l >= size) return // a leaf: no children to compare against
      let largest = i

      ctx.comparisons += 1
      push({ phase, compare: [l, largest], focus: i, note: `Compare ${a[l]} with parent ${a[largest]}` })
      if (a[l] > a[largest]) largest = l

      if (r < size) {
        ctx.comparisons += 1
        push({ phase, compare: [r, largest], focus: i, note: `Compare ${a[r]} with the larger so far, ${a[largest]}` })
        if (a[r] > a[largest]) largest = r
      }

      if (largest === i) {
        push({ phase, focus: i, note: `${a[i]} is already larger than both children, so it stays` })
        return
      }

      const parentValue = a[i]
      const childValue = a[largest]
      ;[a[i], a[largest]] = [a[largest], a[i]]
      ctx.swaps += 1
      push({ phase, swap: [i, largest], focus: largest, note: `Swap ${childValue} up and ${parentValue} down` })
      i = largest
    }
  }

  // Phase 1: bottom-up heapify.
  for (let i = Math.floor(n / 2) - 1; i >= 0; i -= 1) {
    push({ phase: 'build', focus: i, note: `Sift down from index ${i}, holding ${a[i]}` })
    siftDown(i, n, 'build')
  }
  const heapArray = [...a]
  const buildStats = { comparisons: ctx.comparisons, swaps: ctx.swaps }
  const buildEndStep = frames.length - 1
  push({ phase: 'build', note: `Heap built: every parent outranks its children, and ${a[0]} is on top` })

  // Phase 2: repeatedly extract the root into the locked tail.
  for (let end = n - 1; end > 0; end -= 1) {
    const rootValue = a[0]
    const tailValue = a[end]
    ;[a[0], a[end]] = [a[end], a[0]]
    ctx.swaps += 1
    ctx.heapSize = end
    push({ phase: 'sort', swap: [0, end], focus: 0, note: `${rootValue} is the largest left, so it is locked at index ${end}; ${tailValue} takes the root` })
    siftDown(0, end, 'sort')
  }

  ctx.heapSize = 0
  push({ phase: 'done', note: 'Heap empty, and what is left behind is sorted' })

  return {
    frames,
    buildEndStep,
    heapArray,
    sortedArray: [...a],
    stats: {
      build: buildStats,
      sort: { comparisons: ctx.comparisons - buildStats.comparisons, swaps: ctx.swaps - buildStats.swaps },
      total: { comparisons: ctx.comparisons, swaps: ctx.swaps },
      frameCount: frames.length,
    },
  }
}

// True when every parent in a[0..size) outranks both of its children.
export function isMaxHeap(a, size = a.length) {
  for (let i = 0; i < size; i += 1) {
    const l = leftOf(i)
    const r = rightOf(i)
    if (l < size && a[l] > a[i]) return false
    if (r < size && a[r] > a[i]) return false
  }
  return true
}

// ── operation costs (item 34) ───────────────────────────────────────────────────
// Small counting versions of the same sift-up and sift-down, used to measure what
// each priority-queue operation costs on the heap the figure builds. They return
// swap counts; one swap moves an item one level, so a count is at most the height.

function siftUpSwaps(a, i) {
  let s = 0
  while (i > 0) {
    const p = parentOf(i)
    if (a[i] <= a[p]) break
    ;[a[i], a[p]] = [a[p], a[i]]
    i = p
    s += 1
  }
  return s
}

function siftDownSwaps(a, i, size) {
  let s = 0
  for (;;) {
    const l = leftOf(i)
    const r = rightOf(i)
    let m = i
    if (l < size && a[l] > a[m]) m = l
    if (r < size && a[r] > a[m]) m = r
    if (m === i) return s
    ;[a[i], a[m]] = [a[m], a[i]]
    i = m
    s += 1
  }
}

// Bottom-up heapify (the figure's build) and the alternative: insert one at a time.
export function heapifySwaps(values) {
  const a = [...values]
  let s = 0
  for (let i = Math.floor(a.length / 2) - 1; i >= 0; i -= 1) s += siftDownSwaps(a, i, a.length)
  return s
}

export function insertOneByOneSwaps(values) {
  const a = []
  let s = 0
  for (const x of values) {
    a.push(x)
    s += siftUpSwaps(a, a.length - 1)
  }
  return s
}

// Worst cases: heapify's swaps are at most the sum of node heights (n minus the
// number of 1 bits in n, so always below n); one-at-a-time inserts are at most the
// sum of node depths, which grows like n log n.
export function heapifyBound(n) {
  let t = 0
  for (let i = 0; i < n; i += 1) {
    let j = i
    while (leftOf(j) < n) {
      j = leftOf(j)
      t += 1
    }
  }
  return t
}

export function insertBound(n) {
  let t = 0
  for (let i = 1; i < n; i += 1) t += depthOf(i)
  return t
}

export const INSERT_VALUE = 99 // larger than every preset value: an insert that rises all the way
export const RAISED_VALUE = 95 // increase-key target for the smallest item

// What each operation costs on a built max-heap `heap` (the figure's build result).
export function operationCosts(heap) {
  const n = heap.length
  const height = depthOf(n - 1)
  const ins = [...heap, INSERT_VALUE]
  const insertSwaps = siftUpSwaps(ins, ins.length - 1)
  const ex = [...heap]
  ;[ex[0], ex[n - 1]] = [ex[n - 1], ex[0]]
  const extractSwaps = siftDownSwaps(ex, 0, n - 1)
  const minValue = Math.min(...heap)
  const minIndex = heap.indexOf(minValue)
  const ik = [...heap]
  ik[minIndex] = RAISED_VALUE
  const raiseSwaps = siftUpSwaps(ik, minIndex)
  return { n, height, root: heap[0], insertSwaps, extractSwaps, minValue, minIndex, raiseSwaps, insertHeight: depthOf(n) }
}

// Building a heap from n values in ascending order (the worst case for both
// methods), for the scaling table.
export const SCALING_SIZES = [15, 63, 255, 1023, 4095]
export function scalingRow(n) {
  const asc = Array.from({ length: n }, (_, i) => i + 1)
  return { n, heapify: heapifySwaps(asc), insert: insertOneByOneSwaps(asc) }
}
