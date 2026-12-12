// A B+-tree at realistic fan-out, described by arithmetic instead of built in memory.
// The table's ids run 1..n and the index is on id. Every node holds up to FANOUT
// entries: a leaf holds FANOUT ids with their row pointers, and an inner node holds
// FANOUT pointers to nodes of the level below. The tree is packed full from the left,
// as a freshly built index is.

export const FANOUT = 100
export const ROWS_PER_PAGE = 100 // table rows per page, for the cost of a full scan
export const SIZES = [14, 10000, 1000000]
export const DEFAULT_ID = { 14: 9, 10000: 4242, 1000000: 424242 }

// How many nodes each level has, root first, leaves last.
export function treeLevels(n, fanout = FANOUT) {
  const levels = [Math.ceil(n / fanout)]
  while (levels[0] > 1) levels.unshift(Math.ceil(levels[0] / fanout))
  return levels
}

export const treeDepth = (n, fanout = FANOUT) => treeLevels(n, fanout).length

// Pages a full scan reads: the whole table.
export const scanPages = (n) => Math.ceil(n / ROWS_PER_PAGE)

// The nodes read to find one id, root first. For each node: which node of its level it
// is, the ids it covers, how many of its slots are filled, and which slot the lookup
// follows (with the ids that slot covers).
export function lookupPath(n, id, fanout = FANOUT) {
  const levels = treeLevels(n, fanout)
  const depth = levels.length
  return levels.map((nodesAtLevel, level) => {
    const height = depth - 1 - level // 0 for a leaf
    const span = fanout ** (height + 1) // ids one node at this level can cover
    const slotSpan = fanout ** height // ids one slot of this node covers
    const nodeIndex = Math.floor((id - 1) / span)
    const first = nodeIndex * span + 1
    const last = Math.min(n, (nodeIndex + 1) * span)
    const slot = Math.floor((id - first) / slotSpan)
    const slotFirst = first + slot * slotSpan
    let kind = 'inner'
    if (height === 0) kind = 'leaf'
    else if (level === 0) kind = 'root'
    return {
      kind,
      level,
      nodeIndex,
      nodesAtLevel,
      first,
      last,
      slots: Math.ceil((last - first + 1) / slotSpan),
      slot,
      slotFirst,
      slotLast: Math.min(last, slotFirst + slotSpan - 1),
    }
  })
}
