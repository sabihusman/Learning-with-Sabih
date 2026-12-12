import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import {
  D_MODEL,
  SEQ_LEN,
  POSITIONS,
  MATRIX_SIZE,
  peValue,
  peVector,
  similarity,
  cosineSimilarity,
  similarityAtDistance,
  distanceProfile,
  nearerButLessSimilar,
  firstRise,
} from '../app/components/positionalEncodingData'

// Pure-function correctness for the Positional Encoding figure. No page, no browser:
// these assert directly on the same functions the component renders, so a change that
// breaks the figure's central claims (real sin/cos formula, even dims sine, odd dims
// cosine, nearby positions more similar) fails here.

const EPS = 1e-9

test('D_MODEL is even and POSITIONS has SEQ_LEN entries starting at 0', () => {
  expect(D_MODEL % 2).toBe(0)
  expect(POSITIONS.length).toBe(SEQ_LEN)
  expect(POSITIONS[0]).toBe(0)
  expect(POSITIONS[POSITIONS.length - 1]).toBe(SEQ_LEN - 1)
})

test('peVector(0, D_MODEL) is [0,1,0,1,...]: sin(0)=0 and cos(0)=1 in every pair', () => {
  const vec = peVector(0, D_MODEL)
  expect(vec.length).toBe(D_MODEL)
  for (let dim = 0; dim < D_MODEL; dim += 1) {
    expect(vec[dim]).toBeCloseTo(dim % 2 === 0 ? 0 : 1, 9)
  }
})

test('even dims use sine, odd dims use cosine, matching hand-computed values', () => {
  // pos=2, pair i=0 (dims 0,1): angle = 2 / 10000^0 = 2
  expect(peValue(2, 0, D_MODEL)).toBeCloseTo(Math.sin(2), 9)
  expect(peValue(2, 1, D_MODEL)).toBeCloseTo(Math.cos(2), 9)

  // pos=3, pair i=1 (dims 2,3): angle = 3 / 10000^(2 / D_MODEL)
  const angle = 3 / 10000 ** (2 / D_MODEL)
  expect(peValue(3, 2, D_MODEL)).toBeCloseTo(Math.sin(angle), 9)
  expect(peValue(3, 3, D_MODEL)).toBeCloseTo(Math.cos(angle), 9)
})

test('peValue matches a fully independent re-derivation of the formula for several cases', () => {
  const cases: Array<[number, number]> = [
    [0, 0],
    [1, 1],
    [4, 2],
    [5, 5],
    [9, 6],
    [9, 7],
  ]
  for (const [pos, dim] of cases) {
    const pairIndex = Math.floor(dim / 2)
    const expectedAngle = pos / 10000 ** ((2 * pairIndex) / D_MODEL)
    const expected = dim % 2 === 0 ? Math.sin(expectedAngle) : Math.cos(expectedAngle)
    expect(Math.abs(peValue(pos, dim, D_MODEL) - expected)).toBeLessThan(EPS)
  }
})

test('every peVector has the same squared norm (dModel / 2), so raw dot product already orders like cosine similarity', () => {
  for (const pos of POSITIONS) {
    const vec = peVector(pos, D_MODEL)
    const squaredNorm = vec.reduce((sum, v) => sum + v * v, 0)
    expect(squaredNorm).toBeCloseTo(D_MODEL / 2, 9)
  }
})

test('an adjacent position is more similar to a selected position than a distant one', () => {
  const selected = 4
  const adjacent = similarity(selected, selected + 1)
  const distant = similarity(selected, selected + 5)
  expect(adjacent).toBeGreaterThan(distant)

  // the selected position is always maximally similar to itself
  const self = similarity(selected, selected)
  expect(self).toBeGreaterThan(adjacent)
})

test('similarity is symmetric', () => {
  expect(similarity(2, 7)).toBeCloseTo(similarity(7, 2), 9)
})

// ── Position against position (item 48) ───────────────────────────────────────

// Cosine from scratch: build both vectors from the formula and divide by their norms.
function bruteCosine(a: number, b: number, d: number): number {
  const vec = (pos: number) =>
    Array.from({ length: d }, (_, dim) => {
      const ang = pos / 10000 ** ((2 * Math.floor(dim / 2)) / d)
      return dim % 2 === 0 ? Math.sin(ang) : Math.cos(ang)
    })
  const [x, y] = [vec(a), vec(b)]
  const dot = x.reduce((sum, v, i) => sum + v * y[i], 0)
  const norm = (v: number[]) => Math.sqrt(v.reduce((sum, t) => sum + t * t, 0))
  return dot / (norm(x) * norm(y))
}

test('similarity depends only on distance: every cell matches a from-scratch cosine and the closed form', () => {
  for (const d of [12, 64]) {
    for (let a = 0; a < MATRIX_SIZE; a += 1) {
      for (let b = 0; b < MATRIX_SIZE; b += 1) {
        const brute = bruteCosine(a, b, d)
        expect(cosineSimilarity(a, b, d)).toBeCloseTo(brute, 9)
        expect(similarityAtDistance(Math.abs(a - b), d)).toBeCloseTo(brute, 9)
      }
    }
  }
  // the page's example: two pairs four apart, far from each other
  expect(cosineSimilarity(3, 7, 12).toFixed(2)).toBe('0.66')
  expect(cosineSimilarity(150, 154, 12)).toBeCloseTo(cosineSimilarity(3, 7, 12), 9)
})

test('12 dimensions: 0.92 at distance 1, 0.63 at 3, 0.87 at 6; six apart beats two to five apart', () => {
  const profile = distanceProfile(MATRIX_SIZE, 12)
  expect([1, 3, 6].map((k) => profile[k].toFixed(2))).toEqual(['0.92', '0.63', '0.87'])
  expect(nearerButLessSimilar(6, profile)).toEqual([2, 3, 4, 5])
  expect(nearerButLessSimilar(3, profile)).toEqual([])
  expect(profile[0]).toBeCloseTo(1, 12)
})

test('similarity first rises at distance 4, 6 and 44 for 12, 64 and 512 dimensions', () => {
  const firstRiseBrute = (d: number) => {
    for (let k = 1; k <= 400; k += 1) if (bruteCosine(0, k, d) > bruteCosine(0, k - 1, d) + 1e-9) return k
    return null
  }
  expect([12, 64, 512].map((d) => firstRise(d))).toEqual([4, 6, 44])
  expect([12, 64].map(firstRiseBrute)).toEqual([4, 6])
  // within the grid, 512 dimensions never rise
  const big = distanceProfile(MATRIX_SIZE, 512)
  for (let k = 1; k < MATRIX_SIZE; k += 1) expect(big[k]).toBeLessThanOrEqual(big[k - 1])
})

test('similarity grid figure: slider, cell click, and the three sizes', async ({ page }) => {
  const { fig } = await openFigure(page, '/topics/positional-encoding/', 1)
  const slider = fig.getByLabel('distance apart')
  await expect(readoutValue(page, 'similarity')).toHaveText('0.63')
  // The slider is in the server HTML before React attaches its handler, so a fill can
  // land too early, and React then ignores a repeat of the same value. Move it to 5
  // and then to 6, and repeat until the readout follows.
  await expect(async () => {
    await slider.fill('5')
    await slider.fill('6')
    await expect(readoutValue(page, 'similarity')).toHaveText('0.87', { timeout: 500 })
  }).toPass()
  await expect(readoutValue(page, 'nearer but less similar')).toHaveText('2, 3, 4, 5')
  await expect(fig.locator('g[data-rises="yes"]')).toHaveCount(9)

  await fig.locator('rect[data-cell="3-7"]').click()
  await expect(readoutValue(page, 'distance apart')).toHaveText('4')
  await expect(readoutValue(page, 'similarity')).toHaveText('0.66')
  await expect(fig.locator('rect[data-on="yes"]')).toHaveCount(2 * (MATRIX_SIZE - 4))

  await fig.getByRole('button', { name: '512', exact: true }).click()
  await expect(readoutValue(page, 'nearer but less similar')).toHaveText('none')
  await expect(readoutValue(page, 'similarity first rises at distance')).toHaveText('44')
  await expect(fig.locator('g[data-rises="yes"]')).toHaveCount(0)
})
