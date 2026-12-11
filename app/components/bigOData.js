// Big-O (item 38): the six growth lanes, what doubling n does to each, and the extra
// memory each example algorithm needs. Pure functions; the figure only draws them.

// Number of calls the naive recursive Fibonacci makes for fib(n): 2 * Fib(n + 1) - 1,
// from an iterative Fibonacci (no floating-point powers). This is the true count,
// which grows like 1.618^n. For large n the sum passes Number.MAX_SAFE_INTEGER and
// becomes float-approximate; it only feeds comparisons, ratios and rounded displays.
export function fibCalls(n) {
  let a = 0 // Fib(0)
  let b = 1 // Fib(1)
  for (let i = 0; i < n + 1; i += 1) {
    const t = a + b
    a = b
    b = t
  }
  return 2 * a - 1 // a is Fib(n + 1)
}

// Each lane plots its class's growth function, not a count from one implementation
// (which would differ by constant factors). The exception is the last lane: it is the
// real number of calls naive Fibonacci makes.
// space(n) is the extra memory the named algorithm needs beyond its input, in units
// (items or stack frames), for the standard textbook version named in spaceNote.
export const LANES = [
  { key: 'O(1)', label: 'O(1)', algo: 'Array access by index', f: () => 1, spaceLabel: 'O(1)', space: () => 1, spaceNote: 'one address computed' },
  { key: 'O(log n)', label: 'O(log n)', algo: 'Binary search, worst case', f: (n) => Math.max(1, Math.log2(n)), spaceLabel: 'O(1)', space: () => 1, spaceNote: 'a loop with two indexes' },
  { key: 'O(n)', label: 'O(n)', algo: 'Linear scan, worst case', f: (n) => n, spaceLabel: 'O(1)', space: () => 1, spaceNote: 'one index' },
  { key: 'O(n log n)', label: 'O(n log n)', algo: 'Merge sort', f: (n) => n * Math.max(1, Math.log2(n)), spaceLabel: 'O(n)', space: (n) => n, spaceNote: 'a buffer as large as the input' },
  { key: 'O(n^2)', label: 'O(n²)', algo: 'Bubble sort, worst case', f: (n) => n * n, spaceLabel: 'O(1)', space: () => 1, spaceNote: 'swaps in place' },
  { key: 'O(2^n)', label: 'Θ(φⁿ)', algo: 'Naive Fibonacci, within O(2ⁿ)', f: (n) => fibCalls(n), spaceLabel: 'O(n)', space: (n) => n, spaceNote: 'a call stack n deep' },
]

export const N_MAX = 140
export const DEFAULT_N = 20

// Work at 2n divided by work at n, per lane: the "double n" test.
export function doublingFactors(n) {
  return Object.fromEntries(LANES.map((l) => [l.key, l.f(2 * n) / l.f(n)]))
}

export const canDouble = (n) => 2 * n <= N_MAX
