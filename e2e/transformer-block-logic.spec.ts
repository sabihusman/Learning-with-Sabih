import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import {
  B1,
  B2,
  D,
  HIDDEN,
  STAGES,
  TOKENS,
  TOKEN_IDS,
  W1,
  W2,
  attend,
  feedForward,
  layerNorm,
  mean,
  runBlock,
  spread,
  vectorAt,
} from '../app/components/transformerBlockData'

// Pure-logic checks for the transformer block figure (item 49), then figure checks.
// The multi-head figure keeps its own spec, transformer-logic.spec.ts.

const f2 = (v: number[]) => v.map((x) => x.toFixed(2))
const close = (got: number[], want: number[]) => got.forEach((g, i) => expect(g).toBeCloseTo(want[i], 9))

test.describe('transformer block logic', () => {
  test('shapes: 4 dimensions, 8 hidden values, attention weights sum to 1', () => {
    expect([W1.length, W1[0].length, W2.length, W2[0].length, B1.length, B2.length]).toEqual([HIDDEN, D, D, HIDDEN, HIDDEN, D])
    for (const t of TOKENS) {
      expect(t.x.length).toBe(D)
      expect(TOKEN_IDS.reduce((s, id) => s + t.attention[id], 0)).toBeCloseTo(1, 12)
    }
  })

  test('attention is the weighted average of the three word vectors', () => {
    for (const t of TOKENS) {
      const want = [0, 1, 2, 3].map((i) => TOKENS.reduce((s, o) => s + t.attention[o.id] * o.x[i], 0))
      close(attend(t.id).output, want)
    }
    expect(f2(attend('it').output)).toEqual(['0.55', '0.05', '-0.06', '0.37'])
  })

  test('norm leaves mean 0 and spread 1', () => {
    for (const id of TOKEN_IDS) {
      const run = runBlock(id)
      for (const v of [run.norm1, run.output]) {
        expect(mean(v)).toBeCloseTo(0, 9)
        expect(spread(v)).toBeCloseTo(1, 9)
      }
    }
    close(layerNorm([1, 3]), [-1, 1])
  })

  test('feed-forward matches an independent calculation and zeroes the negatives', () => {
    for (const id of TOKEN_IDS) {
      const v = runBlock(id).norm1
      const ff = feedForward(v)
      const pre: number[] = []
      for (let h = 0; h < HIDDEN; h += 1) {
        let s = B1[h]
        for (let i = 0; i < D; i += 1) s += W1[h][i] * v[i]
        pre.push(s)
      }
      const hidden = pre.map((p) => (p > 0 ? p : 0))
      const out: number[] = []
      for (let o = 0; o < D; o += 1) {
        let s = B2[o]
        for (let h = 0; h < HIDDEN; h += 1) s += W2[o][h] * hidden[h]
        out.push(s)
      }
      close(ff.hidden, hidden)
      close(ff.output, out)
      expect(ff.hidden.some((h) => h === 0)).toBe(true)
      expect(ff.hidden.some((h) => h > 0)).toBe(true)
    }
  })

  test('the block for "it": each add keeps what came in, and the output is 4 numbers', () => {
    const run = runBlock('it')
    close(run.sum1, run.x.map((x, i) => x + run.attention.output[i]))
    close(run.sum2, run.norm1.map((x, i) => x + run.ff.output[i]))
    close(run.output, layerNorm(run.sum2))
    expect(f2(run.sum1)).toEqual(['0.75', '-0.25', '0.44', '0.47'])
    expect(f2(run.output)).toEqual(['0.93', '-1.60', '-0.08', '0.75'])
    expect(run.output.length).toBe(run.x.length)
  })

  test('seven steps, and only self-attention reads other words', () => {
    expect(STAGES.map((s) => s.label)).toEqual(['Input', 'Self-attention', 'Add', 'Norm', 'Feed-forward', 'Add', 'Norm'])
    expect(STAGES.filter((s) => s.usesOthers).map((s) => s.id)).toEqual(['attention'])
    const run = runBlock('animal')
    expect(vectorAt(run, 'input')).toBe(run.x)
    expect(vectorAt(run, 'norm2')).toBe(run.output)
  })
})

test.describe('transformer block figure', () => {
  test('stepping through the block for "it"', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/transformers/', 1)
    await expect(readoutValue(page, 'step')).toHaveText('1 of 7: Input')
    await expect(readoutValue(page, 'reads other words')).toHaveText('no')

    await step.click()
    await expect(readoutValue(page, 'step')).toHaveText('2 of 7: Self-attention')
    await expect(readoutValue(page, 'reads other words')).toHaveText('yes')
    await expect(readoutValue(page, 'vector after this step')).toHaveText('0.55, 0.05, -0.06, 0.37')

    await step.click()
    await expect(readoutValue(page, 'vector after this step')).toHaveText('0.75, -0.25, 0.44, 0.47')
    await expect(fig.locator('g[data-skip="skip1"]')).toHaveAttribute('data-live', 'yes')
    await expect(fig).toContainText('Nothing is replaced')

    await clickTimes(step, 4)
    await expect(readoutValue(page, 'step')).toHaveText('7 of 7: Norm')
    await expect(readoutValue(page, 'vector after this step')).toHaveText('0.93, -1.60, -0.08, 0.75')
    await expect(step).toBeDisabled()
  })

  test('picking a step in the diagram, and another word', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/transformers/', 1)
    await fig.locator('g[data-node="ff"]').click()
    await expect(readoutValue(page, 'step')).toHaveText('5 of 7: Feed-forward')
    await expect(fig.locator('[data-off="yes"]')).toHaveCount(5)
    await fig.getByRole('button', { name: 'tired', exact: true }).click()
    await expect(readoutValue(page, 'word')).toHaveText('tired')
    await expect(fig.locator('[data-off="yes"]')).toHaveCount(2)
    await expect(readoutValue(page, 'reads other words')).toHaveText('no')
  })
})
