import { test, expect } from '@playwright/test'
import { openFigure, clickTimes } from './util'
import { CANDIDATES, drawCounts, largestGap, makeRng, nucleus, probsAt, samplingDist, totalOf } from '../app/components/temperatureData'

// Pure-logic checks for the temperature and top-p figure (item 45), then figure checks.

const pct = (x: number) => (x * 100).toFixed(1)
const of = (dist: { word: string }[], word: string) => dist.find((x) => x.word === word) as any

test.describe('temperature and top-p logic', () => {
  test('temperature divides the scores: an independent softmax agrees', () => {
    for (const t of [0.1, 0.5, 1, 1.4, 2]) {
      const exps = CANDIDATES.map((c) => Math.exp(c.logit / t))
      const sum = exps.reduce((a, b) => a + b, 0)
      probsAt(t).forEach((x, i) => expect(x.p).toBeCloseTo(exps[i] / sum, 9))
      expect(probsAt(t).reduce((s, x) => s + x.p, 0)).toBeCloseTo(1, 12)
    }
  })

  test('the probabilities the page quotes', () => {
    expect([pct(of(probsAt(1), 'mat').p), pct(of(probsAt(1), 'floor').p), pct(of(probsAt(1), 'moon').p)]).toEqual(['77.5', '15.7', '0.1'])
    expect([pct(of(probsAt(2), 'mat').p), pct(of(probsAt(2), 'moon').p)]).toEqual(['53.5', '1.9'])
    expect(pct(of(probsAt(0.5), 'mat').p)).toBe('95.6')
  })

  test('top-p 0.90 at temperature 2 keeps mat, floor and chair (92.2%) and rescales them', () => {
    const d = samplingDist(2, 0.9)
    expect(d.filter((x) => x.kept).map((x) => x.word)).toEqual(['mat', 'floor', 'chair'])
    expect(pct(d.filter((x) => x.kept).reduce((s, x) => s + x.p, 0))).toBe('92.2')
    expect(['mat', 'floor', 'chair'].map((w) => pct(of(d, w).q))).toEqual(['58.1', '26.1', '15.8'])
    expect(of(d, 'moon').q).toBe(0)
    // at temperature 1 the same top-p keeps only two words
    expect(samplingDist(1, 0.9).filter((x) => x.kept).map((x) => x.word)).toEqual(['mat', 'floor'])
  })

  test('nucleus properties at every setting: smallest set reaching p, rescaled to 1, top-p 1 keeps all', () => {
    for (let t = 0.1; t <= 2.0001; t += 0.05) {
      const probs = probsAt(t)
      expect(nucleus(probs, 1).every((x) => x.kept)).toBe(true)
      for (let p = 0.1; p <= 0.9501; p += 0.05) {
        const d = nucleus(probs, p)
        const kept = d.filter((x) => x.kept)
        const mass = kept.reduce((s, x) => s + x.p, 0)
        expect(kept.length).toBeGreaterThan(0)
        expect(mass).toBeGreaterThanOrEqual(p - 1e-9)
        // dropping the least likely kept word would fall below p (unless only one is kept)
        if (kept.length > 1) expect(mass - Math.min(...kept.map((x) => x.p))).toBeLessThan(p)
        // every kept word is at least as likely as every cut word
        const cut = d.filter((x) => !x.kept)
        if (cut.length) expect(Math.min(...kept.map((x) => x.p))).toBeGreaterThanOrEqual(Math.max(...cut.map((x) => x.p)))
        expect(d.reduce((s, x) => s + x.q, 0)).toBeCloseTo(1, 12)
      }
    }
  })

  test('repeated sampling: the first ten draws and the shrinking gap the page quotes', () => {
    const d = samplingDist(1, 1)
    const rng = makeRng(1)
    let counts = drawCounts(d, 10, rng).counts
    expect(counts).toEqual({ mat: 7, chair: 2, roof: 1 })
    expect(pct(largestGap(d, counts)!)).toBe('15.7')
    counts = drawCounts(d, 90, rng, counts).counts
    expect(totalOf(counts)).toBe(100)
    expect(pct(largestGap(d, counts)!)).toBe('5.7')
    counts = drawCounts(d, 900, rng, counts).counts
    expect(pct(largestGap(d, counts)!)).toBe('1.1')
    // batching does not matter: ten single draws give the same counts as one batch of ten
    const rng2 = makeRng(1)
    let singles = {}
    for (let i = 0; i < 10; i += 1) singles = drawCounts(d, 1, rng2, singles).counts
    expect(singles).toEqual({ mat: 7, chair: 2, roof: 1 })
  })

  test('a cut word is never sampled', () => {
    const d = samplingDist(2, 0.9)
    const counts = drawCounts(d, 5000, makeRng(7)).counts
    expect(counts.roof).toBeUndefined()
    expect(counts.moon).toBeUndefined()
    expect(largestGap(d, counts)!).toBeLessThan(0.03)
  })
})

test.describe('temperature figure', () => {
  test('top-p greys out the tail; sampling shows the shrinking gap', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/temperature/')
    await expect(fig.locator('g[data-kept="yes"]')).toHaveCount(5)
    const topP = fig.getByRole('slider', { name: 'Top-p' })
    await topP.focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await expect(topP).toHaveValue('0.9')
    await expect(fig.locator('g[data-kept="yes"]')).toHaveCount(2)
    await expect(fig.locator('g[data-word="chair"]')).toContainText('cut (was 5.8%)')
    await page.keyboard.press('End')
    await expect(fig.locator('g[data-kept="yes"]')).toHaveCount(5)

    await clickTimes(fig.getByRole('button', { name: 'Sample a word' }), 10)
    await expect(fig).toContainText('10 samples drawn')
    await expect(fig).toContainText('15.7 points')
    await expect(fig.locator('g[data-word="mat"]')).toContainText('seen 7 (70.0%)')
    await fig.getByRole('button', { name: 'Sample 1000' }).click()
    await expect(fig).toContainText('1010 samples drawn')
    await expect(fig.locator('line[data-observed]')).toHaveCount(5)
    // moving a slider clears the samples
    await fig.getByRole('slider', { name: 'Temperature' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(fig.locator('line[data-observed]')).toHaveCount(0)
  })
})
