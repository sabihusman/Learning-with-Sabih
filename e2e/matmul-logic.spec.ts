import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { PRESETS, canMultiply, cost, multiply, partial, steps } from '../app/components/matmulData'

// Logic checks for the matrix multiplication figure, then the figure.

test.describe('matrix multiplication', () => {
  test('the worked example', () => {
    const [p] = PRESETS
    expect(multiply(p.A, p.B)).toEqual([
      [58, 64],
      [139, 154],
    ])
    expect(cost(2, 3, 2)).toEqual({ multiplications: 12, additions: 8 })
    expect(steps(p.A, p.B)).toHaveLength(12)
  })

  test('order matters, and mismatched inner sizes cannot multiply', () => {
    const [p, swapped, bad] = PRESETS
    expect(multiply(swapped.A, swapped.B)).toEqual([
      [39, 54, 69],
      [49, 68, 87],
      [59, 82, 105],
    ])
    expect(multiply(p.A, p.B)).not.toEqual(multiply(swapped.A, swapped.B))
    expect(canMultiply(bad.A, bad.B)).toBe(false)
    expect(multiply(bad.A, bad.B)).toBeNull()
    expect(steps(bad.A, bad.B)).toHaveLength(0)
  })

  test('partial results build each entry as a running sum', () => {
    const [p] = PRESETS
    expect(partial(p.A, p.B, 1).C[0][0]).toBe(7)
    expect(partial(p.A, p.B, 2).C[0][0]).toBe(25)
    expect(partial(p.A, p.B, 3).C[0][0]).toBe(58)
    expect(partial(p.A, p.B, 12).C).toEqual(multiply(p.A, p.B))
  })

  test('the page counts', () => {
    expect(cost(1000, 1000, 1000).multiplications).toBe(1e9)
    expect(cost(2000, 2000, 2000).multiplications / cost(1000, 1000, 1000).multiplications).toBe(8)
    expect(cost(32, 1024, 1024).multiplications).toBe(33554432)
    expect(cost(32, 1024, 1024).multiplications / (32 * 1024)).toBe(1024)
    expect(cost(64, 512, 256).multiplications).toBe(8388608)
  })
})

test.describe('the figure', () => {
  test('steps an entry, finishes the rest, and handles the shapes', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/matrix-multiplication/')
    await expect(readoutValue(page, 'result')).toHaveText('2 × 2')
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'multiplications')).toHaveText('3 of 12')
    await expect(fig.getByTestId('matrix-C')).toContainText('58')
    const finish = fig.getByRole('button', { name: 'Finish entry' })
    await clickTimes(finish, 3)
    await expect(readoutValue(page, 'multiplications')).toHaveText('12 of 12')
    for (const v of ['58', '64', '139', '154']) await expect(fig.getByTestId('matrix-C')).toContainText(v)
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: '3×2 times 2×3' }).click()
    await expect(readoutValue(page, 'result')).toHaveText('3 × 3')
    await expect(readoutValue(page, 'multiplications')).toHaveText('0 of 18')

    await fig.getByRole('button', { name: '2×3 times 2×3' }).click()
    await expect(readoutValue(page, 'result')).toHaveText('none: inner sizes differ')
    await expect(fig.getByTestId('mismatch')).toHaveText('3 ≠ 2')
    await expect(step).toBeDisabled()
  })

  test('links both ways with Neural Networks and Backpropagation', async ({ page }) => {
    await page.goto('/topics/matrix-multiplication/')
    for (const href of ['/topics/neural-networks/', '/topics/backpropagation/', '/topics/vectors-and-dot-products/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/neural-networks/', '/topics/backpropagation/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/matrix-multiplication/"]')).toHaveCount(1)
    }
  })
})
