import { test, expect } from '@playwright/test'

// The status line claims "Settled" only when the run met its own settle test.
// A run that uses up its steps first says so, and a run that lands on the flat
// ridge is named as such (both used to be mislabelled).

test.describe('gradient descent status', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/gradient-descent/')
  })

  test('at the default rate the right start settles in the local minimum', async ({ page }) => {
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.locator('figure')).toContainText('Settled in the local minimum', { timeout: 20000 })
  })

  test('at learning rate 0.02 the run ends unsettled and says so', async ({ page }) => {
    test.setTimeout(60000)
    await page.locator('input[type="range"]').first().fill('0.02')
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.locator('figure')).toContainText('Ran out of steps before settling', { timeout: 50000 })
    await expect(page.locator('figure')).not.toContainText('Settled in the')
  })

  test('at learning rate 1.52 one step lands on the ridge and the run stops there', async ({ page }) => {
    await page.locator('input[type="range"]').first().fill('1.52')
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.locator('figure')).toContainText('Stopped on the ridge, where the slope is flat', { timeout: 20000 })
  })
})
