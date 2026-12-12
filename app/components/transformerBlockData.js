// One transformer block, small enough to follow by hand. A word's vector goes in,
// passes through self-attention, add, norm, feed-forward, add, norm, and comes out the
// same size. Every number the figure shows is computed here from the constants below;
// the constants themselves (vectors, attention weights, feed-forward weights) are
// hand-set, not learned.
//
// The order is the original transformer's (Vaswani et al. 2017): each sublayer's output
// is added to its input and the sum is then normalized.

export const D = 4
export const HIDDEN = 8

// Three words from the sentence used across the attention topics, with a vector each
// and the attention weights that word puts on all three (each row sums to 1).
export const TOKENS = [
  { id: 'animal', x: [0.9, 0.1, -0.4, 0.6], attention: { animal: 0.7, it: 0.2, tired: 0.1 } },
  { id: 'it', x: [0.2, -0.3, 0.5, 0.1], attention: { animal: 0.6, it: 0.3, tired: 0.1 } },
  { id: 'tired', x: [-0.5, 0.8, 0.3, -0.2], attention: { animal: 0.2, it: 0.5, tired: 0.3 } },
]
export const TOKEN_IDS = TOKENS.map((t) => t.id)
export const tokenById = (id) => TOKENS.find((t) => t.id === id)

// Feed-forward weights: 4 inputs to 8 hidden units, then 8 hidden units back to 4.
// The same weights are used for every word.
export const W1 = [
  [1, 0, 0, -1],
  [0, 1, -1, 0],
  [-1, 0, 1, 0],
  [0, -1, 0, 1],
  [0.5, 0.5, 0, 0],
  [0, 0, 0.5, 0.5],
  [-0.5, 0, 0, -0.5],
  [0, 0.5, 0.5, 0],
]
export const B1 = [0, 0, 0, 0, 0.1, 0.1, 0.1, -0.2]
export const W2 = [
  [0.5, 0, -0.5, 0, 0.4, 0, 0, 0.2],
  [0, 0.5, 0, -0.5, 0, 0.4, 0.2, 0],
  [-0.5, 0, 0.5, 0, 0, 0.2, 0.4, 0],
  [0, -0.5, 0, 0.5, 0.2, 0, 0, 0.4],
]
export const B2 = [0, 0.1, 0, -0.1]

export const add = (a, b) => a.map((v, i) => v + b[i])
export const scale = (a, k) => a.map((v) => v * k)
export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length
export const spread = (a) => {
  const m = mean(a)
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length)
}
const matVec = (m, v) => m.map((row) => row.reduce((s, w, i) => s + w * v[i], 0))

// Layer normalization without the learned scale and shift: subtract the vector's own
// mean, divide by its own spread (standard deviation).
export function layerNorm(v) {
  const m = mean(v)
  const s = spread(v)
  return v.map((t) => (t - m) / s)
}

// Self-attention for one word: a weighted average of all three words' vectors, using
// that word's attention weights. Returns the parts so the figure can show them.
export function attend(id) {
  const token = tokenById(id)
  const parts = TOKENS.map((other) => ({ id: other.id, weight: token.attention[other.id], vector: other.x, scaled: scale(other.x, token.attention[other.id]) }))
  const output = parts.reduce((sum, p) => add(sum, p.scaled), new Array(D).fill(0))
  return { parts, output }
}

// Feed-forward network on ONE vector: widen to 8, zero out the negatives (ReLU),
// narrow back to 4.
export function feedForward(v) {
  const pre = add(matVec(W1, v), B1)
  const hidden = pre.map((t) => Math.max(0, t))
  const output = add(matVec(W2, hidden), B2)
  return { pre, hidden, output }
}

// The whole block for one word, every intermediate vector kept.
export function runBlock(id) {
  const x = tokenById(id).x
  const attention = attend(id)
  const sum1 = add(x, attention.output)
  const norm1 = layerNorm(sum1)
  const ff = feedForward(norm1)
  const sum2 = add(norm1, ff.output)
  const output = layerNorm(sum2)
  return { x, attention, sum1, norm1, ff, sum2, output }
}

// The seven steps, in order. `usesOthers` marks the only step that reads other words.
export const STAGES = [
  { id: 'input', label: 'Input', node: 'input', usesOthers: false },
  { id: 'attention', label: 'Self-attention', node: 'attention', usesOthers: true },
  { id: 'add1', label: 'Add', node: 'add1', usesOthers: false },
  { id: 'norm1', label: 'Norm', node: 'norm1', usesOthers: false },
  { id: 'ff', label: 'Feed-forward', node: 'ff', usesOthers: false },
  { id: 'add2', label: 'Add', node: 'add2', usesOthers: false },
  { id: 'norm2', label: 'Norm', node: 'norm2', usesOthers: false },
]

// The vector the word carries after each step.
export function vectorAt(run, stageId) {
  return { input: run.x, attention: run.attention.output, add1: run.sum1, norm1: run.norm1, ff: run.ff.output, add2: run.sum2, norm2: run.output }[stageId]
}
