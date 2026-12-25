import { test, expect, type Locator } from '@playwright/test'

// Display bugs found in the 2026-12-25 audit of the live site (#397). Each test
// looks at what a reader sees, since the styles and numbers behind them were right.

const box = async (l: Locator) => (await l.boundingBox())!

test('query planning: the plan line is light text on a dark box', async ({ page }) => {
  await page.goto('/topics/query-planning/')
  const plan = page.locator('figure pre').filter({ hasText: /^(Index|Seq) Scan/ })
  await expect(plan).toHaveCSS('background-color', 'rgb(26, 26, 26)')
  await expect(plan).toHaveCSS('color', 'rgb(216, 212, 204)')
})

test('attention: every column word sits above the cells', async ({ page }) => {
  await page.goto('/topics/attention/')
  const map = page.getByRole('img', { name: /Attention weight heatmap/ })
  const cellsTop = (await box(map.getByTestId('cell').first())).y
  const words = map.locator('text[transform]')
  await expect(words).toHaveCount(10)
  const bottoms = await words.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom))
  expect(Math.max(...bottoms)).toBeLessThanOrEqual(cellsTop)
})

// one page per style file that holds a caption rule
for (const slug of ['binary-search-trees', 'replication']) {
  test(`${slug}: the figure caption is smaller than the article text, and grey`, async ({ page }) => {
    await page.goto(`/topics/${slug}/`)
    const captions = page.locator('figure p[class*="caption"]')
    expect(await captions.count()).toBeGreaterThan(0)
    for (const caption of await captions.all()) {
      await expect(caption).toHaveCSS('font-size', '13px')
      await expect(caption).toHaveCSS('color', 'rgb(115, 113, 108)')
    }
  })
}

test.describe('on the smallest phones', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  for (const path of ['/', '/chapters/ai-and-ml/', '/topics/dns/']) {
    test(`${path}: the header fits and the page does not scroll sideways`, async ({ page }) => {
      await page.goto(path)
      const large = await box(page.getByRole('button', { name: 'Large', exact: true }))
      expect(large.x + large.width).toBeLessThanOrEqual(320)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    })
  }
})

test('rlhf: both ends of the scale are named in full', async ({ page }) => {
  await page.goto('/topics/rlhf/')
  const meters = page.getByRole('img', { name: /Preference weight per trait/ })
  const frame = await box(meters)
  const avoids = await box(meters.getByText('avoids', { exact: true }))
  const prefers = await box(meters.getByText('prefers', { exact: true }))
  expect(avoids.x).toBeGreaterThanOrEqual(frame.x)
  expect(prefers.x + prefers.width).toBeLessThanOrEqual(frame.x + frame.width)
})

test('percentiles: the handle leaves the marker numbers readable', async ({ page }) => {
  await page.goto('/topics/percentiles-and-tail-latency/')
  const plot = page.getByRole('img', { name: /Latency distribution/ })
  const number = await box(plot.getByText('39', { exact: true }))
  const handle = await box(plot.locator('path'))
  expect(handle.y).toBeGreaterThanOrEqual(number.y + number.height - 2)
})

test('backpropagation: a tiny negative error shows as 0.000, not -0.000', async ({ page }) => {
  await page.goto('/topics/backpropagation/')
  const figure = page.locator('figure').first()
  await figure.getByLabel('bias of h1').press('Home')
  await expect(figure).toContainText('-6.0')
  await figure.getByRole('button', { name: 'Run both passes' }).click()
  const network = figure.getByRole('group', { name: /The network/ })
  await expect(network).toContainText('0.000')
  await expect(network).not.toContainText('-0.000')
})
