import { test, expect } from '@playwright/test'

// Every page has the same header, and its "Learn with Sabih" wordmark always goes
// back to the home page.

for (const path of ['/', '/chapters/ai-and-ml/', '/topics/dns/', '/topics/backpropagation/']) {
  test(`${path}: the wordmark is in the header and links home`, async ({ page }) => {
    await page.goto(path)
    const home = page.getByTestId('home-link')
    await expect(home).toHaveCount(1)
    await expect(home).toBeVisible()
    await expect(home).toHaveText('Learn with Sabih')
    await expect(home).toHaveAttribute('href', '/')
    await expect(home).toHaveAccessibleName('Learn with Sabih, home page')
  })
}

test('clicking the wordmark from deep in the site lands on the home page', async ({ page }) => {
  await page.goto('/topics/sql-injection/')
  await page.mouse.wheel(0, 2000)
  await expect(page.getByTestId('home-link')).toBeInViewport()
  await page.getByTestId('home-link').click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Computer Science, an interactive study guide')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 800 } })
  test('the header fits: wordmark, search and text size on one row', async ({ page }) => {
    await page.goto('/topics/dns/')
    const header = page.locator('header').first()
    const box = await header.boundingBox()
    expect(box!.height).toBeLessThan(70)
    for (const el of [page.getByTestId('home-link'), page.getByTestId('search-button'), page.getByRole('group', { name: 'Reading text size' })]) {
      const b = await el.boundingBox()
      expect(b!.x + b!.width).toBeLessThanOrEqual(375)
    }
  })
})
