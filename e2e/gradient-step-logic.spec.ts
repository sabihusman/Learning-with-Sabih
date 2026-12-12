import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import {
  EXAMPLE,
  INITIAL,
  PARAM_IDS,
  applyUpdates,
  forward,
  getParam,
  gradient,
  gradientFactors,
  loss,
  nudgeEffect,
  updatedValue,
  withParam,
} from '../app/components/gradientStepData'

// Pure-logic checks for the "one weight, one update" figure (item 51), then figure
// checks. The live-training figure keeps its test in interactions.spec.ts.

const f3 = (x: number) => x.toFixed(3)

// The loss computed from scratch, with no shared code: used to check every gradient
// by nudging its number up and down.
function lossFromScratch(net: typeof INITIAL): number {
  const [x1, x2] = EXAMPLE.x
  const h1 = Math.tanh(net.w[0][0] * x1 + net.w[0][1] * x2 + net.b[0])
  const h2 = Math.tanh(net.w[1][0] * x1 + net.w[1][1] * x2 + net.b[1])
  const p = 1 / (1 + Math.exp(-(net.v[0] * h1 + net.v[1] * h2 + net.c)))
  return -Math.log(p)
}

test.describe('gradient step logic', () => {
  test('forward pass and loss for the starting network', () => {
    const { h, yhat } = forward(INITIAL)
    expect(h.map(f3)).toEqual(['0.380', '0.462'])
    expect(f3(yhat)).toBe('0.524')
    expect(f3(loss(INITIAL))).toBe('0.646')
    expect(loss(INITIAL)).toBeCloseTo(lossFromScratch(INITIAL), 12)
  })

  test('every gradient matches the slope found by nudging that number', () => {
    const eps = 1e-6
    for (const id of PARAM_IDS) {
      const up = lossFromScratch(withParam(INITIAL, id, getParam(INITIAL, id) + eps))
      const down = lossFromScratch(withParam(INITIAL, id, getParam(INITIAL, id) - eps))
      expect(gradient(INITIAL, id)).toBeCloseTo((up - down) / (2 * eps), 6)
    }
  })

  test('the factors multiply to the gradient, and deeper numbers have more of them', () => {
    for (const id of PARAM_IDS) {
      const product = gradientFactors(INITIAL, id).reduce((p, f) => p * f.value, 1)
      expect(product).toBeCloseTo(gradient(INITIAL, id), 12)
    }
    expect(PARAM_IDS.map((id) => gradientFactors(INITIAL, id).length)).toEqual([4, 4, 4, 4, 3, 3, 2, 2, 1])
    expect(gradientFactors(INITIAL, 'v2').map((f) => f3(f.value))).toEqual(['-0.476', '0.462'])
    expect(f3(gradient(INITIAL, 'v2'))).toBe('-0.220')
  })

  test('the update rule, and the page\'s numbers', () => {
    expect(f3(updatedValue(INITIAL, 'v2', 0.5))).toBe('-0.390')
    expect(f3(updatedValue(INITIAL, 'w21', 0.5))).toBe('0.206')
    expect(f3(loss(applyUpdates(INITIAL, ['v2'], 0.5)))).toBe('0.622')
    expect(f3(loss(applyUpdates(INITIAL, PARAM_IDS, 0.5)))).toBe('0.426')
    // every number is updated from gradients taken before any of them moved
    const all = applyUpdates(INITIAL, PARAM_IDS, 0.5)
    for (const id of PARAM_IDS) expect(getParam(all, id)).toBeCloseTo(getParam(INITIAL, id) - 0.5 * gradient(INITIAL, id), 12)
    // and the starting network is left untouched
    expect(INITIAL.v[1]).toBe(-0.5)
  })

  test('each single update lowers the loss, and the nudge check agrees with the gradient', () => {
    for (const id of PARAM_IDS) {
      expect(loss(applyUpdates(INITIAL, [id], 0.5))).toBeLessThan(loss(INITIAL))
      expect(nudgeEffect(INITIAL, id)).toBeCloseTo(gradient(INITIAL, id) * 0.01, 4)
    }
  })

  test('a weight on a zero input has gradient 0', () => {
    const zeroInput = { x: [1, 0], y: 1 }
    expect(Math.abs(gradient(INITIAL, 'w12', zeroInput))).toBe(0)
    expect(gradient(INITIAL, 'w11', zeroInput)).not.toBe(0)
  })
})

test.describe('gradient step figure', () => {
  test('selecting, applying one update, applying all nine, starting over', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/neural-networks/', 1)
    const button = (name: string) => fig.getByRole('button', { name, exact: true })
    await expect(readoutValue(page, 'loss on this example')).toHaveText('0.646')
    await expect(readoutValue(page, 'its gradient')).toHaveText('-0.220')
    await expect(fig.getByTestId('update-line')).toHaveText('-0.500 - 0.5 × (-0.220) = -0.390')

    await button('Apply this update').click()
    await expect(readoutValue(page, 'loss on this example')).toHaveText('0.622')
    await expect(readoutValue(page, 'updates applied')).toHaveText('1')

    await button('Start over').click()
    await expect(readoutValue(page, 'loss on this example')).toHaveText('0.646')
    await button('Apply all nine').click()
    await expect(readoutValue(page, 'loss on this example')).toHaveText('0.426')

    await button('Start over').click()
    await fig.locator('g[data-param="c"]').click()
    await expect(readoutValue(page, 'selected')).toHaveText('bias of the output')
    await expect(readoutValue(page, 'its gradient')).toHaveText('-0.476')
    await button('2').click()
    await expect(fig.getByTestId('update-line')).toHaveText('0.100 - 2 × (-0.476) = 1.052')
  })
})
