// Embeddings (item 47): two small 2D vector spaces and the real arithmetic on them.
// All coordinates are hand-placed; every distance, cosine, sum, and nearest word the
// figures show is computed from them here.

// ── vector helpers ────────────────────────────────────────────────────────────────
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]
export const scale = (a, k) => [a[0] * k, a[1] * k]
export const norm = (a) => Math.hypot(a[0], a[1])
export const distance = (a, b) => norm(sub(a, b))
// Cosine similarity: the cosine of the angle between two vectors. 1 means the same
// direction whatever the lengths; 0 means at right angles.
export const cosine = (a, b) => (a[0] * b[0] + a[1] * b[1]) / (norm(a) * norm(b))
export const mean = (vs) => scale(vs.reduce(add, [0, 0]), 1 / vs.length)

// ── 1. directions and arithmetic ──────────────────────────────────────────────────
// Roughly: x grows with "royalty", y with "female". The placement is deliberately a
// little uneven, so the arithmetic lands near its target, not exactly on it.
// "monarch" points almost exactly the way "king" does but is about twice as long.
export const WORDS2D = {
  man: [1.0, 1.0],
  woman: [1.1, 2.9],
  boy: [0.7, 0.6],
  girl: [0.8, 2.4],
  king: [4.0, 1.2],
  queen: [4.2, 3.1],
  prince: [3.4, 0.7],
  princess: [3.5, 2.7],
  monarch: [8.0, 2.6],
}
export const WORD_IDS = Object.keys(WORDS2D)

export const MEASURES = [
  { id: 'distance', label: 'Straight-line distance' },
  { id: 'cosine', label: 'Cosine (direction)' },
]

// Other words ranked by closeness to a vector under one measure, closest first.
// `exclude` lists word ids to leave out.
export function nearestTo(vector, measure, exclude = []) {
  return WORD_IDS.filter((id) => !exclude.includes(id))
    .map((id) => ({ id, distance: distance(vector, WORDS2D[id]), cosine: cosine(vector, WORDS2D[id]) }))
    .sort((a, b) => (measure === 'cosine' ? b.cosine - a.cosine : a.distance - b.distance))
}

// a - b + c, as in king - man + woman. The three input words are left out of the
// search for the nearest word, which is the standard way such analogies are scored.
export const ANALOGIES = [
  { id: 'queen', a: 'king', b: 'man', c: 'woman' },
  { id: 'princess', a: 'prince', b: 'boy', c: 'girl' },
  { id: 'king', a: 'queen', b: 'woman', c: 'man' },
]

export function analogy({ a, b, c }) {
  const offset = sub(WORDS2D[c], WORDS2D[b])
  const result = add(WORDS2D[a], offset)
  const ranked = nearestTo(result, 'distance', [a, b, c])
  return { a, b, c, offset, result, nearest: ranked[0], runnerUp: ranked[1] }
}

// ── 2. one vector per word, or one per use ────────────────────────────────────────
// Two clusters and the word "bank", which belongs to both. Its static vector sits
// between them. The contextual vector is a toy stand-in for what a transformer does:
// half the word's own vector, half the average of the other known words in the
// sentence (see the Attention topic for the real mixing).
export const CONTEXT_WORDS = {
  money: { v: [5.0, 1.0], group: 'finance' },
  loan: { v: [5.6, 1.6], group: 'finance' },
  cash: { v: [4.6, 1.5], group: 'finance' },
  deposit: { v: [5.3, 0.6], group: 'finance' },
  river: { v: [1.0, 4.6], group: 'river' },
  water: { v: [0.6, 5.2], group: 'river' },
  shore: { v: [1.5, 5.0], group: 'river' },
  mud: { v: [1.2, 4.0], group: 'river' },
}
export const BANK_STATIC = [3.1, 2.94]
export const SELF_WEIGHT = 0.5

export const SENTENCES = [
  { id: 'river', text: 'She sat on the bank of the river.' },
  { id: 'loan', text: 'He paid cash into the bank for a loan.' },
  { id: 'mud', text: 'Mud and water covered the bank.' },
  { id: 'deposit', text: 'The bank holds my money on deposit.' },
]

export const centroid = (group) => mean(Object.values(CONTEXT_WORDS).filter((w) => w.group === group).map((w) => w.v))

// The known context words of a sentence, in order.
export function contextOf(sentence) {
  const tokens = sentence.text.toLowerCase().replace(/[^a-z ]/g, '').split(' ')
  return tokens.filter((t) => CONTEXT_WORDS[t])
}

// The vector used for "bank" in a sentence under each kind of embedding.
export function bankVector(sentence, kind) {
  const context = contextOf(sentence)
  const vector = kind === 'contextual' ? add(scale(BANK_STATIC, SELF_WEIGHT), scale(mean(context.map((w) => CONTEXT_WORDS[w].v)), 1 - SELF_WEIGHT)) : BANK_STATIC
  const toFinance = distance(vector, centroid('finance'))
  const toRiver = distance(vector, centroid('river'))
  return { vector, context, toFinance, toRiver, closer: Math.abs(toFinance - toRiver) < 0.05 ? 'neither' : toFinance < toRiver ? 'finance' : 'river' }
}
