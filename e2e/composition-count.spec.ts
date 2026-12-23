import { test, expect } from '@playwright/test'

// Composition is not free of classes: Robot plus one class per module in use.
test('the composition class count is Robot plus one class per module', async ({ page }) => {
  await page.goto('/topics/composition-vs-inheritance/')
  const count = page.locator('dl > div', { hasText: 'composition classes' }).locator('dd')
  await expect(count).toHaveText('1')
  const modules = page.locator('figure button[aria-pressed]', { hasText: /Module/ })
  await expect(modules).toHaveCount(3)
  for (let i = 0; i < 3; i += 1) {
    await modules.nth(i).click()
    await expect(count).toHaveText(String(i + 2))
  }
})
