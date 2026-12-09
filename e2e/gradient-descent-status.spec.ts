import { test, expect, type Page } from '@playwright/test'
import { readoutValue } from './util'

// The status line claims "Settled" only when the run met its own settle test.
// A run that uses up its steps first says so, and a run that lands on the flat
// ridge is named as such (both used to be mislabelled).

// Set the learning rate with the keyboard (Home = the 0.02 minimum, then 0.01 per
// ArrowRight) and wait until the figure's own readout shows it. Key presses are
// real input events, so React sees them once it has hydrated; a programmatic fill
// that lands before hydration is lost and cannot be repeated (the DOM value
// already matches), and the run would silently use the default 0.12.
async function setRate(page: Page, value: string) {
  const slider = page.locator('input[type="range"]').first()
  const steps = Math.round((Number(value) - 0.02) / 0.01)
  await expect(async () => {
    await slider.focus()
    await slider.press('Home')
    for (let i = 0; i < steps; i += 1) await slider.press('ArrowRight')
    await expect(readoutValue(page, 'lr')).toHaveText(value, { timeout: 1000 })
  }).toPass({ timeout: 30000 })
}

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
    await setRate(page, '0.02')
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.locator('figure')).toContainText('Ran out of steps before settling', { timeout: 50000 })
    await expect(page.locator('figure')).not.toContainText('Settled in the')
  })

  test('at learning rate 1.52 one step lands on the ridge and the run stops there', async ({ page }) => {
    await setRate(page, '1.52')
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.locator('figure')).toContainText('Stopped on the ridge, where the slope is flat', { timeout: 20000 })
  })
})
