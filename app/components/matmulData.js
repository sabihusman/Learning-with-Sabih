// Matrix multiplication, one multiply-add at a time. A is m × n and B is n × p; each
// entry of the m × p result is the dot product of a row of A with a column of B.

export const shape = (M) => [M.length, M[0].length]

export function canMultiply(A, B) {
  return shape(A)[1] === shape(B)[0]
}

export function multiply(A, B) {
  if (!canMultiply(A, B)) return null
  const [m, n] = shape(A)
  const p = shape(B)[1]
  return Array.from({ length: m }, (_, i) =>
    Array.from({ length: p }, (_, j) => {
      let s = 0
      for (let k = 0; k < n; k += 1) s += A[i][k] * B[k][j]
      return s
    }),
  )
}

// Multiplications and additions for an m × n times n × p product, done the plain way.
export const cost = (m, n, p) => ({ multiplications: m * n * p, additions: m * p * (n - 1) })

// Every multiply-add in order: output row i, output column j, inner index k.
export function steps(A, B) {
  if (!canMultiply(A, B)) return []
  const [m, n] = shape(A)
  const p = shape(B)[1]
  const out = []
  for (let i = 0; i < m; i += 1) for (let j = 0; j < p; j += 1) for (let k = 0; k < n; k += 1) out.push({ i, j, k })
  return out
}

// The partial result after the first t multiply-adds: filled entries, the running sum
// of the entry in progress, and which entries are not started.
export function partial(A, B, t) {
  const all = steps(A, B)
  const [m] = shape(A)
  const p = shape(B)[1]
  const C = Array.from({ length: m }, () => Array(p).fill(null))
  for (const { i, j, k } of all.slice(0, t)) C[i][j] = (k === 0 ? 0 : C[i][j]) + A[i][k] * B[k][j]
  return { C, current: t > 0 ? (all[t - 1] ?? null) : null }
}

const A23 = [
  [1, 2, 3],
  [4, 5, 6],
]
const B32 = [
  [7, 8],
  [9, 10],
  [11, 12],
]
export const PRESETS = [
  { id: '2x3-3x2', label: '2×3 times 3×2', A: A23, B: B32 },
  { id: '3x2-2x3', label: '3×2 times 2×3', A: B32, B: A23 },
  { id: 'mismatch', label: '2×3 times 2×3', A: A23, B: A23 },
]
