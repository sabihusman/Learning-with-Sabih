import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import { ACTIVATIONS, LAYERS, STEPS, W, backward, costForShape, countPathMultiplications, forward, gradientByPaths, withBias } from '../app/components/backpropData'

// Logic checks for the backpropagation figure, then the figure.

const f3 = (x: number) => x.toFixed(3)

// The loss computed with one weight changed, for a numerical check of the gradient.
function lossWith(act: string, l: number, j: number, i: number, dw: number) {
  const saved = W[l][j][i]
  W[l][j][i] = saved + dw
  const { p } = forward(act)
  W[l][j][i] = saved
  return -Math.log(p)
}

test.describe('backpropagation', () => {
  for (const act of Object.keys(ACTIVATIONS)) {
    test(`${act}: every gradient matches the slow every-path sum and a numerical nudge`, () => {
      const run = backward(act)
      W.forEach((layer, l) =>
        layer.forEach((row, j) =>
          row.forEach((_, i) => {
            expect(gradientByPaths(act, l, j, i).g).toBeCloseTo(run.gradW[l][j][i], 12)
            if (act === 'tanh') {
              const eps = 1e-6
              const slope = (lossWith(act, l, j, i, eps) - lossWith(act, l, j, i, -eps)) / (2 * eps)
              expect(run.gradW[l][j][i]).toBeCloseTo(slope, 6)
            }
          }),
        ),
      )
    })
  }

  test("tanh run: prediction 0.739, loss 0.303, and the errors layer by layer", () => {
    const r = backward('tanh')
    expect([f3(r.p), f3(r.loss)]).toEqual(['0.739', '0.303'])
    expect(r.delta.slice(1).map((l: number[]) => l.map(f3))).toEqual([['-0.027', '0.053', '0.007'], ['-0.071', '0.127'], ['-0.261']])
    expect([f3(r.gradW[0][0][0]), f3(r.gradW[2][0][0])]).toEqual(['-0.027', '-0.218'])
  })

  test('cost: 27 against 68 here, 50,500 against about 305 million for three layers of 100', () => {
    expect(backward('tanh').multiplications).toBe(27)
    expect(countPathMultiplications('tanh')).toBe(68)
    expect(costForShape(LAYERS)).toEqual({ weights: 14, backprop: 27, paths: 68 })
    expect(costForShape([100, 100, 100, 100, 1])).toEqual({ weights: 30100, backprop: 50500, paths: 305070100 })
  })

  test('saturation and dead ReLUs remove gradients', () => {
    const sat = backward('tanh', withBias(3))
    expect(f3(sat.z[1][0])).toBe('4.100')
    expect(f3(ACTIVATIONS.tanh.slope(sat.z[1][0]))).toBe('0.001')
    expect(Math.abs(sat.gradW[0][0][0])).toBeLessThan(5e-4)
    // the weights out of h1 still learn
    expect(Math.abs(sat.gradW[1][0][0])).toBeGreaterThan(0.01)
    const relu = backward('relu')
    expect(relu.gradW.flat(2).filter((g: number) => g === 0)).toHaveLength(7)
    const dead = backward('relu', withBias(-2))
    expect(dead.gradW[0][0].map((g: number) => Math.abs(g))).toEqual([0, 0])
  })

  test('the stepper visits every neuron forward, then every neuron backward', () => {
    expect(STEPS).toHaveLength(12)
    expect(STEPS.slice(0, 6).every((s: { pass: string }) => s.pass === 'forward')).toBe(true)
    expect(STEPS.slice(6).map((s: { layer: number }) => s.layer)).toEqual([3, 2, 2, 1, 1, 1])
  })
})

test('backpropagation figure: both passes, a weight, and saturation', async ({ page }) => {
  const { fig, step } = await openFigure(page, '/topics/backpropagation/')
  await expect(readoutValue(page, 'its gradient')).toHaveText('after the backward pass reaches it')
  await clickTimes(step, 6)
  await expect(readoutValue(page, 'loss')).toHaveText('0.303')
  await clickTimes(step, 6)
  await expect(readoutValue(page, 'its gradient')).toHaveText('-0.027')
  await expect(fig.locator('[data-delta="out"]')).toHaveText('-0.261')
  await fig.locator('g[data-weight="2-0-0"]').click()
  await expect(fig.getByTestId('gradient-line')).toContainText('0.834 × -0.261 = -0.218')
  await fig.getByLabel('bias of h1').fill('3')
  await fig.locator('g[data-weight="0-0-0"]').click()
  await expect(readoutValue(page, 'its gradient')).toHaveText(/^-?0\.000$/)
  await expect(readoutValue(page, 'weights with no gradient')).toHaveText('2 of 14')
})
