// Colours of the words drawn inside the 3D figures. Kept apart from the scenes so a test can check
// them without loading three.js. Words are always drawn solid: a see-through word falls below 4.5:1
// on the figure's background (#415), so a weaker word is grey and a stronger one is red.
import { ACCENT, INK, FADE } from './vizPalette'

const hexToRgb = (h) => [Number.parseInt(h.slice(1, 3), 16), Number.parseInt(h.slice(3, 5), 16), Number.parseInt(h.slice(5, 7), 16)]
const FADE_RGB = hexToRgb(FADE)
const ACCENT_RGB = hexToRgb(ACCENT)

// From grey to red by t in [0,1].
export const fadeToAccent = (t) => {
  const c = FADE_RGB.map((a, i) => Math.round(a + (ACCENT_RGB[i] - a) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

// Attention: the selected word is red, the others are tinted by their weight; with nothing
// selected, all are ink.
export function attentionColor(selected, anySelected, weight) {
  if (selected) return ACCENT
  if (anySelected) return fadeToAccent(weight)
  return INK
}

// Embeddings. state: 'selected' | 'neighbor' | 'dim' | 'normal'
export function embeddingLabelColor(state) {
  if (state === 'dim') return FADE
  if (state === 'selected' || state === 'neighbor') return ACCENT
  return INK
}
