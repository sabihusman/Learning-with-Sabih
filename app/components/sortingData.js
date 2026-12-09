// Deterministic engine for the Sorting topic. Four real, instrumented sorts emit one
// frame per operation; every counter in a frame is accumulated as the algorithm runs.
//
// Items are { v, tag }: v is the sort key, tag names the item ("5a", "5b") so that
// equal keys can be told apart and stability can be checked. Sorts compare v only.
//
// Merge sort and quicksort also record their recursion: one node per call, with the
// range it covers and its depth, so the figure can draw the call tree under the bars.

// A permutation of 1..14, fixed so every visit is identical and all sorts race on the
// same input (the figure's original array).
export const SHUFFLED = [8, 3, 11, 6, 14, 1, 9, 4, 13, 7, 2, 12, 5, 10]

const tagged = (values) => {
  const seen = {}
  return values.map((v) => {
    seen[v] = (seen[v] || 0) + 1
    return { v, tag: `${v}${'abcdefgh'[seen[v] - 1]}` }
  })
}

// Duplicates: 1..7, each twice, in a fixed shuffled order. The first copy of each
// value is tagged a, the second b, so a stable sort must end with every a before its b.
export const DUPLICATES = [4, 6, 2, 7, 1, 4, 5, 3, 6, 1, 7, 3, 5, 2]

export const INPUTS = [
  { id: 'shuffled', label: 'shuffled', values: SHUFFLED },
  { id: 'sorted', label: 'already sorted', values: Array.from({ length: 14 }, (_, i) => i + 1) },
  { id: 'duplicates', label: 'with duplicates', values: DUPLICATES },
]

export const PIVOTS = [
  { id: 'last', label: 'last element' },
  { id: 'middle', label: 'middle element' },
]

export const ALGOS = [
  { id: 'bubble', label: 'Bubble sort', secondary: 'swaps', stable: true },
  { id: 'insertion', label: 'Insertion sort', secondary: 'moves', stable: true },
  { id: 'merge', label: 'Merge sort', secondary: 'moves', stable: true },
  { id: 'quick', label: 'Quicksort', secondary: 'swaps', stable: false },
]

export const itemsFor = (inputId) => tagged(INPUTS.find((i) => i.id === inputId).values)

// ── frame recorder shared by all four sorts ─────────────────────────────────────────
function recorder(items) {
  const a = items.map((x) => ({ ...x }))
  const n = a.length
  const st = {
    a,
    c: 0, // comparisons
    s: 0, // swaps or moves
    depth: 0,
    peakDepth: 0,
    buffer: 0, // extra cells in use (merge sort's merge buffer)
    peakBuffer: 0,
    nodes: [], // recursion tree: { id, lo, hi, depth, pivot? }
    nodeState: [], // per node: 'called' | 'active' | 'done'
    frames: [],
  }
  st.push = (extra) => {
    st.frames.push({
      arr: st.a.map((x) => ({ ...x })),
      compare: null,
      write: null,
      pivot: null,
      range: null,
      settledFrom: n,
      settledTo: 0,
      comparisons: st.c,
      secondary: st.s,
      depth: st.depth,
      peakDepth: st.peakDepth,
      buffer: st.buffer,
      peakBuffer: st.peakBuffer,
      nodeState: [...st.nodeState],
      ...extra,
    })
  }
  st.push({ settledFrom: n, note: 'Press Step or Play to sort.' })
  st.node = (lo, hi) => {
    const id = st.nodes.length
    st.nodes.push({ id, lo, hi, depth: st.depth })
    st.nodeState.push('called')
    return id
  }
  st.enter = () => {
    st.depth += 1
    st.peakDepth = Math.max(st.peakDepth, st.depth)
  }
  st.leave = () => {
    st.depth -= 1
  }
  st.finish = (label) => {
    st.push({ settledFrom: 0, settledTo: n, done: true, note: `Sorted: ${st.c} comparisons, ${st.s} ${label}.` })
    return { frames: st.frames, nodes: st.nodes }
  }
  return st
}

function bubble(items) {
  const st = recorder(items)
  const { a } = st
  const n = a.length
  for (let i = 0; i < n - 1; i += 1) {
    let swappedThisPass = false
    for (let j = 0; j < n - 1 - i; j += 1) {
      st.c += 1
      const swap = a[j].v > a[j + 1].v
      if (swap) {
        ;[a[j], a[j + 1]] = [a[j + 1], a[j]]
        st.s += 1
        swappedThisPass = true
      }
      st.push({ compare: [j, j + 1], settledFrom: n - i, note: swap ? `Swap positions ${j} and ${j + 1}.` : `Compare positions ${j} and ${j + 1}.` })
    }
    // standard early exit: a full pass with no swaps means the array is sorted
    if (!swappedThisPass) break
  }
  return st.finish('swaps')
}

function insertion(items) {
  const st = recorder(items)
  const { a } = st
  const n = a.length
  for (let i = 1; i < n; i += 1) {
    let j = i
    while (j > 0) {
      st.c += 1
      const shift = a[j - 1].v > a[j].v
      if (shift) {
        ;[a[j - 1], a[j]] = [a[j], a[j - 1]]
        st.s += 1
      }
      st.push({ compare: [j - 1, j], settledTo: i, note: shift ? `Shift position ${j} left.` : `Compare positions ${j - 1} and ${j}.` })
      if (!shift) break
      j -= 1
    }
  }
  return st.finish('moves')
}

function merge(items) {
  const st = recorder(items)
  const { a } = st
  const n = a.length
  function mergeRange(id, lo, mid, hi) {
    const left = a.slice(lo, mid + 1)
    const right = a.slice(mid + 1, hi + 1)
    st.buffer = left.length + right.length
    st.peakBuffer = Math.max(st.peakBuffer, st.buffer)
    st.nodeState[id] = 'active'
    let i = 0
    let j = 0
    let k = lo
    const place = (item) => {
      a[k] = item
      st.s += 1
      st.push({ write: k, range: [lo, hi], note: `Merge ${lo}..${mid} with ${mid + 1}..${hi}: ${hi - lo + 1} items copied out to a buffer and written back in order.` })
      k += 1
    }
    while (i < left.length && j < right.length) {
      st.c += 1
      // <= takes from the left half on a tie: this is what makes merge sort stable
      if (left[i].v <= right[j].v) place(left[i++])
      else place(right[j++])
    }
    while (i < left.length) place(left[i++])
    while (j < right.length) place(right[j++])
    st.buffer = 0
    st.nodeState[id] = 'done'
  }
  function sort(lo, hi) {
    st.enter()
    const id = st.node(lo, hi)
    if (lo >= hi) {
      st.nodeState[id] = 'done'
      st.push({ range: [lo, hi], note: `Range ${lo}..${hi} holds one item: already sorted.` })
      st.leave()
      return
    }
    const mid = (lo + hi) >> 1
    st.nodeState[id] = 'active'
    st.push({ range: [lo, hi], note: `Split ${lo}..${hi} into ${lo}..${mid} and ${mid + 1}..${hi}.` })
    st.nodeState[id] = 'called'
    sort(lo, mid)
    sort(mid + 1, hi)
    mergeRange(id, lo, mid, hi)
    st.leave()
  }
  sort(0, n - 1)
  return st.finish('moves')
}

function quick(items, pivotRule = 'last') {
  const st = recorder(items)
  const { a } = st
  const n = a.length
  const swap = (i, j) => {
    if (i === j) return false
    ;[a[i], a[j]] = [a[j], a[i]]
    st.s += 1
    return true
  }
  // Lomuto partition around a[hi]; with the middle rule, the middle item is first
  // swapped to the end so the same partition code runs.
  function partition(id, lo, hi) {
    if (pivotRule === 'middle') {
      const mid = (lo + hi) >> 1
      if (swap(mid, hi)) st.push({ compare: [mid, hi], pivot: hi, range: [lo, hi], note: `Move the middle item, ${a[hi].tag}, to the end to use it as the pivot.` })
    }
    const p = a[hi]
    let i = lo
    for (let j = lo; j < hi; j += 1) {
      st.c += 1
      const less = a[j].v < p.v
      if (less) swap(i, j)
      st.push({
        compare: [less ? i : j, hi],
        pivot: hi,
        range: [lo, hi],
        note: less ? `${a[i].tag} < pivot ${p.tag}: move it into the low side.` : `${a[j].tag} is not less than pivot ${p.tag}: it stays on the high side.`,
      })
      if (less) i += 1
    }
    swap(i, hi)
    st.nodes[id].pivot = i
    st.nodeState[id] = 'done'
    st.push({ write: i, pivot: i, range: [lo, hi], note: `Pivot ${p.tag} lands at position ${i}, its final place: everything left of it is smaller.` })
    return i
  }
  function sort(lo, hi) {
    if (lo > hi) return
    st.enter()
    const id = st.node(lo, hi)
    if (lo === hi) {
      st.nodeState[id] = 'done'
      st.nodes[id].pivot = lo
      st.push({ range: [lo, hi], note: `Range ${lo}..${hi} holds one item: already in place.` })
      st.leave()
      return
    }
    st.nodeState[id] = 'active'
    const p = partition(id, lo, hi)
    sort(lo, p - 1)
    sort(p + 1, hi)
    st.leave()
  }
  sort(0, n - 1)
  return st.finish('swaps')
}

export function runSort(algoId, inputId, pivotRule = 'last') {
  const items = itemsFor(inputId)
  if (algoId === 'bubble') return bubble(items)
  if (algoId === 'insertion') return insertion(items)
  if (algoId === 'merge') return merge(items)
  return quick(items, pivotRule)
}

// Did equal keys keep their original order? Returns the pairs that were reversed,
// e.g. ['5b before 5a'].
export function stabilityBreaks(arr) {
  const out = []
  for (let i = 0; i < arr.length; i += 1) {
    for (let j = i + 1; j < arr.length; j += 1) {
      if (arr[i].v === arr[j].v && arr[i].tag > arr[j].tag) out.push(`${arr[i].tag} before ${arr[j].tag}`)
    }
  }
  return out
}

// Extra memory each sort needs beyond the array, as the figure states it.
export function memoryNote(algoId, frame) {
  if (algoId === 'merge') return `buffer ${frame.buffer} (peak ${frame.peakBuffer}), stack ${frame.depth} (peak ${frame.peakDepth})`
  if (algoId === 'quick') return `stack ${frame.depth} (peak ${frame.peakDepth}), no buffer`
  return '1 temporary item, no stack'
}
