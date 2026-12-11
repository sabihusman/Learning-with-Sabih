// Dynamic programming (item 37): Fibonacci three ways, naive recursion, memoized
// recursion (top-down) and a filled table (bottom-up), plus coin change, the
// optimization example that shows optimal substructure. Pure functions; the figures
// only draw what these return.

// ── Fibonacci ─────────────────────────────────────────────────────────────────────
// Real call trees. Naive: every fib(k) for k >= 2 expands into fib(k-1) and fib(k-2).
// Memoized: the first time a value is reached it is computed (expands); every later
// appearance is a cache hit drawn as a leaf. Node count = the real number of calls.
export function buildNaive(k) {
  if (k <= 1) return { k, type: 'base', children: [] }
  return { k, type: 'compute', children: [buildNaive(k - 1), buildNaive(k - 2)] }
}

export function buildMemo(k) {
  const computed = new Set()
  const rec = (j) => {
    if (j <= 1) return { k: j, type: 'base', children: [] }
    if (computed.has(j)) return { k: j, type: 'cached', children: [] }
    computed.add(j)
    return { k: j, type: 'compute', children: [rec(j - 1), rec(j - 2)] }
  }
  return rec(k)
}

// Counts of each node type in a call tree.
export function callCounts(root) {
  const c = { calls: 0, compute: 0, base: 0, cached: 0, depth: 0 }
  ;(function walk(n, d) {
    c.calls += 1
    c[n.type] += 1
    c.depth = Math.max(c.depth, d)
    n.children.forEach((ch) => walk(ch, d + 1))
  })(root, 1)
  return c
}

export function fibValue(n) {
  let a = 0
  let b = 1
  for (let i = 0; i < n; i += 1) [a, b] = [b, a + b]
  return a
}

// Bottom-up: fill fib[0..n] left to right, each cell from the two before it. One
// frame per cell; additions counts the real additions done so far.
export function fibTable(n) {
  const cells = []
  const frames = [{ cells: [], current: null, from: [], additions: 0 }]
  for (let i = 0; i <= n; i += 1) {
    const value = i <= 1 ? i : cells[i - 1] + cells[i - 2]
    cells.push(value)
    frames.push({ cells: [...cells], current: i, from: i <= 1 ? [] : [i - 1, i - 2], additions: Math.max(0, i - 1) })
  }
  return frames
}

// ── coin change ───────────────────────────────────────────────────────────────────
// Fewest coins that sum to an amount, with unlimited coins of each value.
// best[a] = 1 + min over coins c <= a of best[a - c]; best[0] = 0.
// Optimal substructure: the best way to make a ends with some coin c, and what is left,
// a - c, must itself be made the best way, or swapping in a better way would beat it.
export const COIN_SETS = {
  odd: [1, 3, 4],
  us: [1, 5, 10, 25],
}

export function coinChangeFrames(coins, amount) {
  const best = [0]
  const choice = [null]
  const frames = [{ best: [0], choice: [null], current: 0, candidates: [] }]
  for (let a = 1; a <= amount; a += 1) {
    const candidates = coins
      .filter((c) => c <= a && best[a - c] !== Infinity)
      .map((c) => ({ coin: c, from: a - c, total: best[a - c] + 1 }))
    let pick = null
    for (const cand of candidates) if (!pick || cand.total < pick.total) pick = cand
    best.push(pick ? pick.total : Infinity)
    choice.push(pick ? pick.coin : null)
    frames.push({ best: [...best], choice: [...choice], current: a, candidates, pick })
  }
  return frames
}

// Follow the stored choices back from the amount to 0: the coins of one optimal answer.
export function traceCoins(choice, amount) {
  const coins = []
  let a = amount
  while (a > 0 && choice[a] != null) {
    coins.push(choice[a])
    a -= choice[a]
  }
  return coins
}

// Greedy: always take the largest coin that fits. Fast, and wrong for some coin sets.
export function greedyCoins(coins, amount) {
  const sorted = [...coins].sort((x, y) => y - x)
  const out = []
  let a = amount
  for (const c of sorted) {
    while (a >= c) {
      out.push(c)
      a -= c
    }
  }
  return a === 0 ? out : null
}
