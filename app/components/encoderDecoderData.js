// The attention-mask rule: what is each word ALLOWED to attend to, not the actual
// attention weights. Reuses the shared attention sentence unmodified so this topic
// reads as a direct sequel to Attention and Transformers.
import { SENTENCE } from './attentionData'
import { INK, FADE, PAPER } from './vizPalette'

export { SENTENCE, INK, FADE, PAPER }

// A Spanish translation of the sentence, for the cross-attention mode: the decoder
// writes these words while looking at the English input. Nine words against ten:
// Spanish drops the pronoun, so "it" has no word of its own.
export const TARGET = ['el', 'animal', 'no', 'cruzó', 'la', 'calle', 'porque', 'estaba', 'cansado']

export const MODES = ['encoder', 'decoder', 'cross']

// The words doing the looking (rows) and the words being looked at (columns). In the
// encoder and decoder modes both are the one sentence. In cross mode the rows are the
// output words being written and the columns are the input words.
export function rowWords(mode) {
  return mode === 'cross' ? TARGET : SENTENCE
}
export function colWords() {
  return SENTENCE
}

// Can rowIndex (the word doing the looking) attend to colIndex (the word being
// looked at)? Encoder: every word sees every word, no restriction. Decoder: causal
// mask, a word sees itself and only the words before it (colIndex <= rowIndex),
// because generation is left to right and later words do not exist yet. Cross: an
// output word sees every input word, because the whole input was read before any
// output was written.
export function canAttend(mode, rowIndex, colIndex) {
  if (mode === 'decoder') return colIndex <= rowIndex
  return true
}

// Full rows x columns boolean grid for a mode, computed cell by cell from canAttend.
export function maskGrid(mode) {
  return rowWords(mode).map((_, row) => colWords(mode).map((_, col) => canAttend(mode, row, col)))
}

// Which words a given row (word) can see under the current mode, for the readout.
export function visibleWords(mode, rowIndex) {
  return colWords(mode).filter((_, col) => canAttend(mode, rowIndex, col))
}

// How many cells are allowed, and how many there are.
export function allowedCount(mode) {
  const grid = maskGrid(mode)
  return { allowed: grid.flat().filter(Boolean).length, total: grid.length * grid[0].length }
}

// In cross mode the decoder also attends over its own output so far, under the causal
// mask: the output word at rowIndex sees itself and the output words before it.
export function ownWordsSoFar(rowIndex) {
  return TARGET.slice(0, rowIndex + 1)
}
