import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { PRESETS, RANGE, angleDegrees, cosine, dot, magnitude, unit } from '../app/components/vectorsData'

// Logic checks for the vectors figure, then the figure.

test.describe('dot product, magnitude, cosine', () => {
  test('the worked example and its variations', () => {
    expect(dot([3, 4], [4, 3])).toBe(24)
    expect(magnitude([3, 4])).toBe(5)
    expect(cosine([3, 4], [4, 3])).toBeCloseTo(0.96, 12)
    expect(angleDegrees([3, 4], [4, 3])!.toFixed(1)).toBe('16.3')
    expect(dot([3, 4], [8, 6])).toBe(48)
    expect(cosine([3, 4], [8, 6])).toBeCloseTo(0.96, 12)
    expect(dot([3, 4], [-4, 3])).toBe(0)
    expect(dot([3, 4], [-3, -4])).toBe(-25)
    expect(cosine([3, 4], [-3, -4])).toBeCloseTo(-1, 12)
  })

  test('the formulas work in any dimension, and the questions check out', () => {
    expect(dot([2, 1, 3], [1, 4, 0])).toBe(6)
    expect(magnitude([6, 8])).toBe(10)
    const a = [1, -2, 0.5, 3]
    const b = [0.3, 4, -1, 2]
    expect(dot(a, b)).toBeCloseTo(magnitude(a) * magnitude(b) * cosine(a, b)!, 12)
    // for unit vectors the dot product is the cosine
    expect(dot(unit(a), unit(b))).toBeCloseTo(cosine(a, b)!, 12)
  })

  test('a zero vector has no direction', () => {
    expect(cosine([0, 0], [1, 2])).toBeNull()
    expect(angleDegrees([0, 0], [1, 2])).toBeNull()
  })

  test('every preset fits on the grid', () => {
    for (const p of PRESETS) for (const v of [...p.a, ...p.b]) expect(Math.abs(v)).toBeLessThanOrEqual(RANGE)
  })
})

test.describe('the figure', () => {
  test('presets, keyboard moves and the sum line', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/vectors-and-dot-products/')
    await expect(readoutValue(page, 'a · b')).toHaveText('24')
    await expect(readoutValue(page, 'cosine similarity')).toHaveText('0.960')
    await expect(fig.getByTestId('dot-line')).toContainText('a · b = 3 × 4 + 4 × 3 = 24')

    await fig.getByRole('button', { name: 'b twice as long' }).click()
    await expect(readoutValue(page, 'a · b')).toHaveText('48')
    await expect(readoutValue(page, 'cosine similarity')).toHaveText('0.960')
    await fig.getByRole('button', { name: 'at right angles' }).click()
    await expect(readoutValue(page, 'a · b')).toHaveText('0')
    await expect(readoutValue(page, 'angle')).toHaveText('90.0°')
    await fig.getByRole('button', { name: 'opposite' }).click()
    await expect(readoutValue(page, 'cosine similarity')).toHaveText('-1.000')

    await fig.getByRole('button', { name: 'worked example' }).click()
    const hb = fig.getByTestId('handle-b')
    await hb.focus()
    await page.keyboard.press('ArrowUp')
    await expect(readoutValue(page, 'b')).toHaveText('(4, 4)')
    await expect(readoutValue(page, 'a · b')).toHaveText('28')
  })

  test('dragging a tip moves the vector to the nearest grid point', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/vectors-and-dot-products/')
    const svg = fig.locator('svg[role="img"]').first()
    await svg.scrollIntoViewIfNeeded()
    const box = (await svg.boundingBox())!
    const unitPx = box.width / (2 * RANGE + 1)
    const at = (x: number, y: number) => [box.x + box.width / 2 + x * unitPx, box.y + box.height / 2 - y * unitPx]
    const [sx, sy] = at(3, 4)
    const [ex, ey] = at(-2, 5)
    await page.mouse.move(sx, sy)
    await page.mouse.down()
    await page.mouse.move(ex, ey, { steps: 6 })
    await page.mouse.up()
    await expect(readoutValue(page, 'a')).toHaveText('(-2, 5)')
    await expect(readoutValue(page, 'a · b')).toHaveText('7')
  })

  test('links both ways with Embeddings and Attention', async ({ page }) => {
    await page.goto('/topics/vectors-and-dot-products/')
    for (const href of ['/topics/embeddings/', '/topics/attention/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeVisible()
    }
    for (const path of ['/topics/embeddings/', '/topics/attention/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/vectors-and-dot-products/"]')).toHaveCount(1)
    }
  })
})
