// Linked list vs array (item 36): the operation traces for the comparison figure,
// a small memory model for the cache-line counter, and the dynamic-array growth trace.
// Pure functions; the figures only draw what these return.

// One fixed value set held by BOTH structures, so every operation runs on identical data.
export const VALUES = [17, 4, 42, 8, 23, 15, 16]
export const N = VALUES.length
export const INSERT_VALUE = 99
export const MIDDLE = 3 // the fixed "middle" position for insert-in-middle and delete

// ── memory model ──────────────────────────────────────────────────────────────────
// Each value is 8 bytes. A cache line, the unit the processor moves between main
// memory and its caches, is 64 bytes, so one line holds 8 array slots. The array has
// room for 8 values in one block starting on a line boundary: line 0. Each list node
// is 16 bytes (8 for the value, 8 for the next pointer) and was allocated at a
// different time, so the nodes sit on scattered lines. Allocator bookkeeping is left out.
export const VALUE_BYTES = 8
export const NODE_BYTES = 16
export const LINE_BYTES = 64
export const MEMORY_LINES = 16
export const ARRAY_CAPACITY = LINE_BYTES / VALUE_BYTES // 8
export const ARRAY_LINE = 0
export const NODE_LINES = [5, 11, 2, 14, 8, 3, 12] // where node i was allocated
export const NEW_NODE_LINE = 9

// What each memory line holds, for drawing the strip.
export function memoryMap() {
  const lines = Array.from({ length: MEMORY_LINES }, () => null)
  lines[ARRAY_LINE] = { kind: 'array' }
  NODE_LINES.forEach((line, i) => {
    lines[line] = { kind: 'node', id: i, value: VALUES[i] }
  })
  lines[NEW_NODE_LINE] = { kind: 'new', value: INSERT_VALUE }
  return lines
}

const nodeLines = (ids) => [...new Set(ids.map((id) => (id === 'new' ? NEW_NODE_LINE : NODE_LINES[id])))]

// ── operation traces ──────────────────────────────────────────────────────────────
// One snapshot per unit of real work. Array snapshots move elements between slots;
// list snapshots walk a cursor and rewire pointers. Counters are real counts:
// array = elements shifted; list = nodes walked + pointers written; both = distinct
// cache lines touched so far under the memory model above.
const cellsInit = () => VALUES.map((v, i) => ({ id: `c${i}`, value: v }))

export function arrayStates(op, accessIndex) {
  const touched = [ARRAY_LINE] // every array operation stays inside its one block
  if (op === 'front' || op === 'middle') {
    const pos = op === 'front' ? 0 : MIDDLE
    const slots = [...cellsInit(), null] // the spare eighth slot takes the shifted tail
    const out = [{ slots: [...slots], hi: null, shifts: 0, lines: [], note: 'array ready' }]
    let shifts = 0
    for (let k = N - 1; k >= pos; k -= 1) {
      slots[k + 1] = slots[k]
      slots[k] = null
      shifts += 1
      out.push({ slots: [...slots], hi: k + 1, shifts, lines: touched, note: `shift element ${k} to ${k + 1}` })
    }
    slots[pos] = { id: 'cNew', value: INSERT_VALUE }
    out.push({ slots: [...slots], hi: pos, shifts, lines: touched, note: `write ${INSERT_VALUE} into the gap at ${pos}` })
    return out
  }
  if (op === 'delete') {
    const pos = MIDDLE
    const slots = [...cellsInit()]
    const out = [{ slots: [...slots], hi: null, shifts: 0, lines: [], note: 'array ready' }]
    slots[pos] = null
    out.push({ slots: [...slots], hi: pos, shifts: 0, lines: touched, note: `remove element at ${pos}` })
    let shifts = 0
    for (let k = pos + 1; k < N; k += 1) {
      slots[k - 1] = slots[k]
      slots[k] = null
      shifts += 1
      out.push({ slots: [...slots], hi: k - 1, shifts, lines: touched, note: `shift element ${k} to ${k - 1}` })
    }
    return out
  }
  const slots = cellsInit()
  return [
    { slots: [...slots], hi: null, shifts: 0, lines: [], note: 'array ready' },
    { slots: [...slots], hi: accessIndex, shifts: 0, lines: touched, note: `jump straight to index ${accessIndex}` },
  ]
}

// Reaching node w means reading nodes 0..w: each one is read to find the next.
const upTo = (w) => Array.from({ length: w + 1 }, (_, i) => i)

export function listStates(op, accessIndex) {
  const ids = VALUES.map((_, i) => i)
  const base = { order: [...ids], newNode: null, deletedId: null, cursor: null, walked: 0, pointers: 0 }
  const ready = { ...base, lines: [], note: 'list ready' }
  if (op === 'front') {
    return [ready, { ...base, order: ['new', ...ids], newNode: { after: null }, pointers: 2, lines: nodeLines(['new']), note: 'point new node at head, repoint head' }]
  }
  if (op === 'middle' || op === 'delete') {
    const pos = MIDDLE
    const predIdx = pos - 1
    const out = [ready]
    for (let w = 1; w <= predIdx; w += 1) {
      out.push({ ...base, cursor: w, walked: w, lines: nodeLines(upTo(w)), note: `walk to node ${w}` })
    }
    if (op === 'middle') {
      const order = [...ids]
      order.splice(pos, 0, 'new')
      out.push({ ...base, order, newNode: { after: predIdx }, cursor: predIdx, walked: predIdx, pointers: 2, lines: nodeLines([...upTo(predIdx), 'new']), note: `rewire node ${predIdx} and the new node` })
    } else {
      // node pos is read too: its next pointer is what node predIdx must now point to
      out.push({ ...base, order: ids.filter((x) => x !== pos), deletedId: pos, cursor: predIdx, walked: predIdx, pointers: 1, lines: nodeLines([...upTo(predIdx), pos]), note: `point node ${predIdx} past the deleted node` })
    }
    return out
  }
  const out = [ready]
  if (accessIndex === 0) {
    out.push({ ...base, cursor: 0, lines: nodeLines([0]), note: 'node at index 0 is the head' })
  } else {
    for (let w = 1; w <= accessIndex; w += 1) {
      out.push({ ...base, cursor: w, walked: w, lines: nodeLines(upTo(w)), note: `walk to node ${w}` })
    }
  }
  return out
}

// ── dynamic array growth ──────────────────────────────────────────────────────────
// Append values 1..n to an array that starts with room for one. When it is full, the
// next append allocates a bigger block, copies every existing value across, then
// writes the new one. 'double' grows the capacity to twice its size; 'one' grows it
// by a single slot, so every append after the first is a resize.
export const APPENDS = 16
export const GROWTH = { double: (c) => c * 2, one: (c) => c + 1 }

export function growthTrace(mode, n = APPENDS) {
  const grow = GROWTH[mode]
  let capacity = 1
  let length = 0
  let copies = 0
  const frames = [{ length, capacity, copies, writes: 0, copied: 0, resized: false, note: 'empty array with room for 1' }]
  for (let k = 1; k <= n; k += 1) {
    let copied = 0
    let resized = false
    if (length === capacity) {
      const next = grow(capacity)
      copied = length
      copies += copied
      capacity = next
      resized = true
    }
    length += 1
    const writes = length + copies
    frames.push({
      length,
      capacity,
      copies,
      writes,
      copied,
      resized,
      note: resized
        ? `full: allocate room for ${capacity}, copy ${plural(copied, 'value')}, then write ${k}`
        : `append ${k} into a free slot`,
    })
  }
  return frames
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
