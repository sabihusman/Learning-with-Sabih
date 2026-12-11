// Hand-authored candidate next-words for one context, plus the real softmax-with-
// temperature math. The base scores (logits) are hand-set so the lesson is legible:
// "mat" is the obvious top choice, "floor" and "chair" are plausible alternatives,
// "roof" is unusual, and "moon" is nonsense. This is NOT a real model predicting;
// the prose says so. The temperature math, however, is exactly what models use.

export const CONTEXT = 'The cat sat on the ___'

// Candidates with hand-authored base logits (higher = more plausible).
export const CANDIDATES = [
  { word: 'mat', logit: 5.2 },
  { word: 'floor', logit: 3.6 },
  { word: 'chair', logit: 2.6 },
  { word: 'roof', logit: 0.8 },
  { word: 'moon', logit: -1.5 },
]

export const T_MIN = 0.1
export const T_MAX = 2.0

// Softmax(logits / T). Subtract the max for numerical stability before exp.
export function probsAt(temperature) {
  const T = Math.max(temperature, 1e-6)
  const scaled = CANDIDATES.map((c) => c.logit / T)
  const mx = Math.max(...scaled)
  const exps = scaled.map((s) => Math.exp(s - mx))
  const sum = exps.reduce((a, b) => a + b, 0)
  return CANDIDATES.map((c, i) => ({ word: c.word, p: exps[i] / sum }))
}

export function entropy(probs) {
  // bits; useful as a one-number readout of how "flat" the distribution is.
  return -probs.reduce((s, x) => s + (x.p > 0 ? x.p * Math.log2(x.p) : 0), 0)
}

// Pick a word according to the given probabilities. Caller passes a random number in
// [0, 1) so determinism stays at the call site (only sampling is random; base scores
// and the math are pure).
export function sampleWith(probs, r) {
  let acc = 0
  for (const x of probs) {
    acc += x.p
    if (r < acc) return x.word
  }
  return probs[probs.length - 1].word
}

// ── top-p (nucleus) sampling and repeated draws (item 45) ─────────────────────────
export const P_MIN = 0.1
export const P_MAX = 1

// Top-p: after temperature, rank the words by probability and keep the smallest set
// whose probabilities add up to at least topP (the "nucleus"). Everything else is cut
// and cannot be sampled. The kept words are rescaled so they sum to 1: q is the
// probability each word is actually sampled with. topP = 1 keeps every word.
export function nucleus(probs, topP) {
  const order = [...probs].sort((a, b) => b.p - a.p)
  const kept = new Set()
  let mass = 0
  for (const x of order) {
    if (topP < 1 && kept.size > 0 && mass >= topP - 1e-12) break
    kept.add(x.word)
    mass += x.p
  }
  return probs.map((x) => ({ word: x.word, p: x.p, kept: kept.has(x.word), q: kept.has(x.word) ? x.p / mass : 0 }))
}

// The full sampling distribution for a temperature and a top-p setting.
export function samplingDist(temperature, topP) {
  return nucleus(probsAt(temperature), topP)
}

// Small seeded generator, so a run of samples is reproducible.
export function makeRng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Draw n words from a sampling distribution, adding to existing counts.
export function drawCounts(dist, n, rng, counts = {}) {
  const asProbs = dist.map((x) => ({ word: x.word, p: x.q }))
  const next = { ...counts }
  let last = null
  for (let i = 0; i < n; i += 1) {
    last = sampleWith(asProbs, rng())
    next[last] = (next[last] || 0) + 1
  }
  return { counts: next, last }
}

export const totalOf = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)

// Largest difference, over the words, between the share of samples a word received
// and the probability it was sampled with. Shrinks as the number of samples grows.
export function largestGap(dist, counts) {
  const n = totalOf(counts)
  if (n === 0) return null
  return Math.max(...dist.map((x) => Math.abs((counts[x.word] || 0) / n - x.q)))
}
