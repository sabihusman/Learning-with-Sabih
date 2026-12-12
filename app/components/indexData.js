// Fixed, deterministic dataset and the real step-by-step "how the engine finds rows"
// frames for the Indexes topic. No randomness: ROWS is a literal in physical (insert)
// order, INDEX is the same rows sorted by the searched column, and every "rows
// examined" count below is produced by actually running the strategy, not authored.
//
// Two strategies:
//   - full scan (no index): walk every row in physical order, checking each. The engine
//     reads the whole table, so it examines all N rows.
//   - index lookup: read the root of a small B+-tree, follow one pointer to a leaf,
//     find the key there, and, for a range, walk along the linked leaves. It reads two
//     or three index nodes and only the table rows that match.

// physical order (as inserted); `score` is the searched column and is deliberately
// unsorted here, so the sorted index below is genuinely a different order.
export const ROWS = [
  { id: 1, score: 37 },
  { id: 2, score: 19 },
  { id: 3, score: 52 },
  { id: 4, score: 8 },
  { id: 5, score: 44 },
  { id: 6, score: 29 },
  { id: 7, score: 61 },
  { id: 8, score: 15 },
  { id: 9, score: 48 },
  { id: 10, score: 33 },
  { id: 11, score: 23 },
  { id: 12, score: 56 },
  { id: 13, score: 41 },
  { id: 14, score: 12 },
]

export const N = ROWS.length

// the index entries: the searched column sorted ascending, each entry pointing back to
// its row id. In a B+-tree these entries live in the leaves.
export const INDEX = [...ROWS].sort((a, b) => a.score - b.score).map((r) => ({ score: r.score, id: r.id }))

// The B+-tree over those entries. Leaves hold up to LEAF_SIZE entries each, in order,
// and each leaf links to the next. The root holds only separator keys: the first key of
// every leaf after the first, with one pointer per leaf. A real tree has hundreds of
// keys per node; four keeps this one small enough to draw whole.
export const LEAF_SIZE = 4
export const LEAVES = Array.from({ length: Math.ceil(INDEX.length / LEAF_SIZE) }, (_, k) =>
  INDEX.slice(k * LEAF_SIZE, (k + 1) * LEAF_SIZE).map((e, j) => ({ ...e, pos: k * LEAF_SIZE + j })),
)
export const ROOT_KEYS = LEAVES.slice(1).map((leaf) => leaf[0].score)

// Which leaf the root sends a value to: the number of separator keys it is at least.
export function childFor(value) {
  return ROOT_KEYS.filter((key) => value >= key).length
}

// preset queries the reader can pick; clicking a table row also builds an eq query
export const QUERIES = [
  { id: 'eq44', type: 'eq', value: 44, label: 'score = 44' },
  { id: 'eq8', type: 'eq', value: 8, label: 'score = 8' },
  { id: 'eq50', type: 'eq', value: 50, label: 'score = 50 (no match)' },
  { id: 'r30_50', type: 'range', lo: 30, hi: 50, label: 'score between 30 and 50' },
  { id: 'r10_25', type: 'range', lo: 10, hi: 25, label: 'score between 10 and 25' },
]

export const queryLabel = (q) => (q.type === 'eq' ? `score = ${q.value}` : `score between ${q.lo} and ${q.hi}`)
export const querySql = (q) =>
  q.type === 'eq' ? `SELECT * FROM users WHERE score = ${q.value};` : `SELECT * FROM users WHERE score BETWEEN ${q.lo} AND ${q.hi};`

const matches = (row, q) => (q.type === 'eq' ? row.score === q.value : row.score >= q.lo && row.score <= q.hi)

// ── full scan: examine every row in physical order ────────────────────────────────
function scanFrames(q) {
  const frames = []
  const matched = []
  for (let i = 0; i < ROWS.length; i += 1) {
    if (matches(ROWS[i], q)) matched.push(ROWS[i].id)
    frames.push({
      mode: 'scan',
      nodesRead: 0,
      cursor: i,
      examined: i + 1,
      matched: [...matched],
      done: i === ROWS.length - 1,
      status: `Full scan: checked row ${i + 1} of ${ROWS.length}`,
    })
  }
  const last = frames[frames.length - 1]
  last.status = `Full scan examined all ${ROWS.length} rows, found ${matched.length} match${matched.length === 1 ? '' : 'es'}`
  return frames
}

// ── index lookup: root, then one leaf, then along the leaf links for a range ─────────
function describeChild(child, target) {
  if (child === 0) return `${target} is below ${ROOT_KEYS[0]}, so follow the first pointer`
  if (child === ROOT_KEYS.length) return `${target} is at least ${ROOT_KEYS[child - 1]}, so follow the last pointer`
  return `${target} is at least ${ROOT_KEYS[child - 1]} and below ${ROOT_KEYS[child]}, so follow pointer ${child + 1}`
}

function indexFrames(q) {
  const frames = []
  const matched = []
  const target = q.type === 'eq' ? q.value : q.lo
  let nodesRead = 0
  // 1. the root: compare with the separator keys and pick one pointer
  let child = childFor(target)
  const rootChild = child
  const push = (frame) => frames.push({ mode: 'index', examined: matched.length, nodesRead, rootChild, matched: [...matched], ...frame })
  nodesRead += 1
  push({ phase: 'root', child, status: `Read the root. ${describeChild(child, target)}.` })

  // 2. the leaf that pointer leads to
  nodesRead += 1
  push({ phase: 'leaf', child, status: `Read leaf ${child + 1}: its keys are ${LEAVES[child].map((e) => e.score).join(', ')}.` })

  if (q.type === 'eq') {
    const hit = LEAVES[child].find((e) => e.score === q.value)
    if (hit) matched.push(hit.id)
    push({
      phase: hit ? 'found' : 'notfound',
      child,
      pos: hit ? hit.pos : -1,
      done: true,
      status: hit
        ? `Found ${q.value} in the leaf. Its pointer leads to row ${hit.id}: ${nodesRead} index nodes and 1 table row read.`
        : `${q.value} is not in the leaf, so no row matches: ${nodesRead} index nodes read and no table rows.`,
    })
    return frames
  }

  // 3. a range: start at the first key that is at least lo, walk forward, and follow
  // the link to the next leaf when this one runs out
  let pos = LEAVES[child].find((e) => e.score >= q.lo)?.pos ?? (child + 1) * LEAF_SIZE
  while (pos < INDEX.length && INDEX[pos].score <= q.hi) {
    const leaf = Math.floor(pos / LEAF_SIZE)
    if (leaf !== child) {
      child = leaf
      nodesRead += 1
      push({ phase: 'link', child, status: `End of the leaf. Follow its link to leaf ${child + 1}, the next in key order.` })
    }
    matched.push(INDEX[pos].id)
    push({ phase: 'walk', child, pos, status: `${INDEX[pos].score} is in range: fetch row ${INDEX[pos].id}.` })
    pos += 1
  }
  push({
    phase: 'stop',
    child,
    pos: pos < INDEX.length ? pos : -1,
    done: true,
    status: `${pos < INDEX.length ? `${INDEX[pos].score} is past ${q.hi}, so the walk stops` : 'The index ends, so the walk stops'}: ${nodesRead} index nodes and ${matched.length} table row${matched.length === 1 ? '' : 's'} read.`,
  })
  return frames
}

// Build the full deterministic frame list for a (query, indexed) pair. The animation
// just advances an index into this array; every count in it is real.
export function buildFrames(q, indexed) {
  return indexed ? indexFrames(q) : scanFrames(q)
}
