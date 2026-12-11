// Binary search tree operations for the BST figure (item 35). Pure and immutable:
// every operation returns a new root and never mutates the old one, so the figure
// can keep the "before" tree on screen while a walk plays.
//
// Duplicate policy: this tree holds distinct values. insert() of a value already
// present returns the tree unchanged with duplicate: true, and the figure refuses it.
// Real trees pick a rule instead (equals always go one side, or a node keeps a count).

export const BALANCED = [4, 2, 6, 1, 3, 5, 7] // fills both sides evenly: the shortest tree
export const SHUFFLED = [3, 6, 1, 5, 7, 2, 4] // one fixed "random" order: in between
export const DEGENERATE = [1, 2, 3, 4, 5, 6, 7] // sorted: every node a right child, a line

const node = (value, left = null, right = null) => ({ value, left, right })

export function contains(root, v) {
  let n = root
  while (n) {
    if (v === n.value) return true
    n = v < n.value ? n.left : n.right
  }
  return false
}

// { root, path, duplicate }: path is the existing nodes compared on the way down.
export function insert(root, v) {
  const path = []
  let duplicate = false
  function rec(n) {
    if (!n) return node(v)
    path.push(n.value)
    if (v < n.value) return { ...n, left: rec(n.left) }
    if (v > n.value) return { ...n, right: rec(n.right) }
    duplicate = true
    return n
  }
  const next = rec(root)
  return { root: duplicate ? root : next, path, duplicate }
}

// { path, found }: path is every node compared, ending at the match or a dead end.
export function search(root, v) {
  const path = []
  let n = root
  while (n) {
    path.push(n.value)
    if (v === n.value) return { path, found: true }
    n = v < n.value ? n.left : n.right
  }
  return { path, found: false }
}

function minNode(n) {
  while (n.left) n = n.left
  return n
}

// Hibbard deletion with the in-order successor.
// Returns { root, found, path, kind, successor, successorPath }:
//   path          the nodes compared to find v (ends at v when found)
//   kind          'leaf' | 'one-child' | 'two-children' | null when not found
//   successor     for two children: the smallest value in v's right subtree, which
//                 takes v's place
//   successorPath the nodes walked to reach it: v's right child, then left links
export function remove(root, v) {
  const { path, found } = search(root, v)
  if (!found) return { root, found: false, path, kind: null, successor: null, successorPath: [] }
  let kind = null
  let successor = null
  let successorPath = []
  function rec(n) {
    if (v < n.value) return { ...n, left: rec(n.left) }
    if (v > n.value) return { ...n, right: rec(n.right) }
    if (!n.left && !n.right) {
      kind = 'leaf'
      return null
    }
    if (!n.left || !n.right) {
      kind = 'one-child'
      return n.left || n.right
    }
    kind = 'two-children'
    successorPath = []
    for (let s = n.right; s; s = s.left) successorPath.push(s.value)
    successor = minNode(n.right).value
    // the successor has no left child, so removing it from the right subtree is
    // always the leaf or one-child case
    return { ...n, value: successor, right: removeValue(n.right, successor) }
  }
  return { root: rec(root), found: true, path, kind, successor, successorPath }
}

function removeValue(n, v) {
  if (!n) return null
  if (v < n.value) return { ...n, left: removeValue(n.left, v) }
  if (v > n.value) return { ...n, right: removeValue(n.right, v) }
  if (!n.left) return n.right
  if (!n.right) return n.left
  const s = minNode(n.right).value
  return { ...n, value: s, right: removeValue(n.right, s) }
}

// Left subtree, node, right subtree: for a valid BST this lists the values sorted.
export function inorder(root) {
  const out = []
  ;(function walk(n) {
    if (!n) return
    walk(n.left)
    out.push(n.value)
    walk(n.right)
  })(root)
  return out
}

// Height counted in levels: an empty tree is 0, a single node is 1.
export function heightOf(root) {
  return root ? 1 + Math.max(heightOf(root.left), heightOf(root.right)) : 0
}

export function countOf(root) {
  return root ? 1 + countOf(root.left) + countOf(root.right) : 0
}

// The shortest any tree of n nodes can be: a full tree of h levels holds 2^h - 1.
export function minHeight(n) {
  return n === 0 ? 0 : Math.ceil(Math.log2(n + 1))
}

export function buildTree(values) {
  return values.reduce((root, v) => insert(root, v).root, null)
}

// Every node obeys the ordering rule against all of its ancestors' bounds.
export function isBst(root, lo = -Infinity, hi = Infinity) {
  if (!root) return true
  if (!(root.value > lo && root.value < hi)) return false
  return isBst(root.left, lo, root.value) && isBst(root.right, root.value, hi)
}

// In-order x-index + depth layout: each node's column is its in-order rank, so a
// parent sits between its two subtrees and a sorted insert order draws a diagonal.
export function layoutTree(root) {
  const pos = new Map()
  let xi = 0
  ;(function walk(n, depth) {
    if (!n) return
    walk(n.left, depth + 1)
    pos.set(n.value, { x: xi++, depth })
    walk(n.right, depth + 1)
  })(root, 0)
  const edges = []
  ;(function walk(n) {
    if (!n) return
    for (const child of [n.left, n.right]) {
      if (child) {
        edges.push([n.value, child.value])
        walk(child)
      }
    }
  })(root)
  return { pos, edges }
}
