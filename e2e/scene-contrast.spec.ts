import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { PAPER } from '../app/components/vizPalette'
import { WORDS, attentionRow } from '../app/components/attentionData'
import { attentionColor, embeddingLabelColor, fadeToAccent } from '../app/components/sceneColors'

// Words inside the 3D figures are pixels, so contrast.spec.ts cannot read them (#415). This checks
// the colours they are drawn with, and that they are drawn solid on the background they are
// measured against. The 3D library shifts colours slightly as it draws: measured on screen, grey is
// 5.2:1 or more and red 4.8:1.

const rgb = (colour: string) =>
  colour.startsWith('#') ? [1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16)) : (colour.match(/\d+/g) ?? []).map(Number)
const luminance = (colour: string) => {
  const [r, g, b] = rgb(colour).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (colour: string) => (luminance(PAPER) + 0.05) / (luminance(colour) + 0.05)

test('attention: every word is readable, whichever word is selected', () => {
  let words = 0
  for (const query of WORDS) {
    for (const scaled of [true, false]) {
      const { weights } = attentionRow(query.id, { scaled })
      const most = Math.max(...weights)
      for (const word of WORDS) {
        words += 1
        expect(contrast(attentionColor(word.id === query.id, true, weights[word.id] / most)), `${word.label} from ${query.label}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  }
  expect(words).toBe(200)
  expect(contrast(attentionColor(false, false, 0))).toBeGreaterThanOrEqual(4.5)
  // a nudged score can give any weight
  for (let t = 0; t <= 100; t += 1) expect(contrast(fadeToAccent(t / 100)), `weight ${t}%`).toBeGreaterThanOrEqual(4.5)
})

test('embeddings: every word is readable, and a word that is not picked looks different', () => {
  for (const state of ['selected', 'neighbor', 'dim', 'normal']) expect(contrast(embeddingLabelColor(state)), state).toBeGreaterThanOrEqual(4.5)
  expect(embeddingLabelColor('dim')).not.toBe(embeddingLabelColor('selected'))
})

test('the words are drawn solid, in those colours, on that background', () => {
  for (const [scene, colour] of [['AttentionScene', 'color={color}'], ['EmbeddingsScene', 'color={embeddingLabelColor(state)}']]) {
    const source = readFileSync(`app/components/${scene}.jsx`, 'utf8')
    const text = source.match(/<Text\b[\s\S]*?<\/Text>/g) ?? []
    expect(text, scene).toHaveLength(1)
    expect(text[0], scene).toContain(colour)
    expect(text[0], scene).not.toMatch(/opacity/i)
    expect(source, scene).toContain('<color attach="background" args={[PAPER]} />')
  }
  expect(readFileSync('app/components/AttentionScene.jsx', 'utf8')).toContain('const color = attentionColor(selected, anySelected, weight)')
})
