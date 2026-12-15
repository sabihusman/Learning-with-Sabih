// Vectors as lists of numbers: the dot product, magnitude and cosine similarity, for
// any number of entries. The figure uses two entries so the vectors can be drawn.

export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
export const magnitude = (a) => Math.sqrt(dot(a, a))
// null for a zero vector, which has no direction
export function cosine(a, b) {
  const m = magnitude(a) * magnitude(b)
  return m === 0 ? null : dot(a, b) / m
}
export function angleDegrees(a, b) {
  const c = cosine(a, b)
  return c === null ? null : (Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI
}
export const unit = (a) => {
  const m = magnitude(a)
  return m === 0 ? a : a.map((x) => x / m)
}

export const RANGE = 8 // the grid runs from -8 to 8 on both axes

export const PRESETS = [
  { id: 'worked', label: 'worked example', a: [3, 4], b: [4, 3] },
  { id: 'longer', label: 'b twice as long', a: [3, 4], b: [8, 6] },
  { id: 'right-angle', label: 'at right angles', a: [3, 4], b: [-4, 3] },
  { id: 'opposite', label: 'opposite', a: [3, 4], b: [-3, -4] },
]

export const clampCell = (v) => Math.max(-RANGE, Math.min(RANGE, Math.round(v)))
