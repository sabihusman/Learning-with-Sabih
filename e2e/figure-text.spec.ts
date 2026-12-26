import { test, expect } from '@playwright/test'
import { SECTIONS } from '../app/topicList'

// The article's paragraph and code styles used to win over a figure's own classes, so
// notes, labels and code boxes inside figures showed at the wrong size or colour (#400).

// Runs in the page. For every paragraph and code box inside a figure, compares what its own
// class asks for with what the reader gets, and returns the differences.
function overridden() {
  const PROPS = ['font-size', 'color', 'background-color']
  const own: CSSStyleRule[] = []
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && /^\.[\w-]+$/.test(rule.selectorText)) own.push(rule)
    }
  }
  const probe = document.body.appendChild(document.createElement('div'))
  const wrong: string[] = []
  let checked = 0
  for (const el of document.querySelectorAll('figure p[class], figure pre[class]')) {
    const mine = own.filter((rule) => el.matches(rule.selectorText))
    for (const prop of PROPS) {
      const asked = mine.map((rule) => rule.style.getPropertyValue(prop)).filter(Boolean).pop()
      if (!asked) continue
      probe.style.cssText = `${prop}: ${asked}`
      const want = getComputedStyle(probe).getPropertyValue(prop)
      const got = getComputedStyle(el).getPropertyValue(prop)
      checked += 1
      if (want !== got) wrong.push(`${el.className} ${prop}: asks for ${want}, shows ${got}`)
    }
  }
  probe.remove()
  return { wrong, checked }
}

// The styles are in the built pages, so the sweep leaves scripts off. That keeps 95 page
// loads light while other specs run beside it.
test.describe('every topic page', () => {
  test.use({ javaScriptEnabled: false })
  for (const section of SECTIONS) {
    test(`${section.name}: text and code in every figure keep their own style`, async ({ page }) => {
      test.setTimeout(90_000)
      let compared = 0
      for (const { slug } of section.topics) {
        await page.goto(`/topics/${slug}/`)
        const { wrong, checked } = await page.evaluate(overridden)
        expect.soft(wrong, slug).toEqual([])
        compared += checked
      }
      // a page may have no such text, but a chapter without any means the check is broken
      expect(compared).toBeGreaterThan(section.topics.length)
    })
  }
})

const GREY = 'rgb(115, 113, 108)'

test('a note in a figure is 13 px and grey', async ({ page }) => {
  await page.goto('/topics/rlhf/')
  const note = page.getByText(/^No language model runs here/)
  await expect(note).toHaveCSS('font-size', '13px')
  await expect(note).toHaveCSS('color', GREY)
})

test('a note that appears after a click is 13 px too', async ({ page }) => {
  await page.goto('/topics/composition-vs-inheritance/')
  const button = page.getByRole('button', { name: 'Upgrade FlightModule' })
  const note = page.locator('figure p[class*="note"]')
  await expect(note).toHaveCount(0)
  await button.click()
  await expect(note).toHaveCSS('font-size', '13px')
})

test('a code box in a figure has its own shade, and 13 px code', async ({ page }) => {
  await page.goto('/topics/joins/')
  const sql = page.locator('figure pre').first()
  await expect(sql).toHaveCSS('background-color', 'rgb(244, 242, 236)')
  await expect(sql).toHaveCSS('font-size', '13px')
})

test('paragraphs in the article keep the article style', async ({ page }) => {
  await page.goto('/topics/joins/')
  const text = page.locator('article > p').first()
  await expect(text).toHaveCSS('font-size', '16px')
  await expect(text).toHaveCSS('margin-bottom', '20px')
  await page.getByRole('button', { name: 'Large', exact: true }).click()
  await expect(text).not.toHaveCSS('font-size', '16px')
})
