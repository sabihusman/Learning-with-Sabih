import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { SECTIONS } from '../app/topicList'
import * as palette from '../app/components/vizPalette'
import { lowContrast } from './contrast'

// Small text needs 4.5:1 against what is behind it (#415).

test('amber and olive are swapped for a darker shade when they are text', () => {
  expect(palette.textColor(palette.AMBER)).toBe(palette.AMBER_TEXT)
  expect(palette.textColor(palette.OLIVE)).toBe(palette.OLIVE_TEXT)
  expect(palette.textColor(palette.BLUE)).toBe(palette.BLUE)
})

test('the style sheet and the figure palette use the same grey and amber for text', () => {
  const css = readFileSync('app/globals.css', 'utf8')
  expect(css).toContain(`--fade: ${palette.FADE};`)
  expect(css).toContain(`--amber-text: ${palette.AMBER_TEXT};`)
})

test('the text colours are dark enough on every pale background', async ({ page }) => {
  const text = { FADE: palette.FADE, AMBER_TEXT: palette.AMBER_TEXT, OLIVE_TEXT: palette.OLIVE_TEXT }
  const pale = Object.entries(palette).filter(([name]) => /_BG$|^(PAPER|CARD|PANEL)$/.test(name)) as [string, string][]
  expect(pale.length).toBeGreaterThan(7)
  const row = (bg: string, name: string, colour: string) => `<p style="background:${bg};color:${colour}">${name}</p>`
  await page.setContent(pale.flatMap(([on, bg]) => Object.entries(text).map(([name, c]) => row(bg, `${name} on ${on}`, c))).join(''))
  expect(await page.evaluate(lowContrast)).toEqual({ low: [], checked: pale.length * 3 })
})

test('the check itself finds pale text in a page and in a drawing', async ({ page }) => {
  await page.setContent(`
    <p style="color:#73716c;background:#f0ede6">grey</p>
    <p style="opacity:0.5">faded</p>
    <svg width="200" height="60"><rect width="200" height="60" fill="#1f6f5c"/><text x="20" y="35" fill="#fff">white on green</text></svg>
    <svg width="200" height="60"><rect width="200" height="60" fill="#f6e7c8"/><text x="20" y="35" fill="#b07a2e">amber</text></svg>`)
  const { low, checked } = await page.evaluate(lowContrast)
  expect(checked).toBe(4)
  expect(low.map((line) => line.split('"')[1])).toEqual(['grey', 'faded', 'amber'])
})

// As the pages load, before any figure is used. Scripts stay off, which keeps 95 page loads light,
// and reduced motion skips the fade-ins, so nothing is measured half shown.
test.describe('every topic page', () => {
  test.use({ javaScriptEnabled: false, contextOptions: { reducedMotion: 'reduce' } })
  for (const section of SECTIONS) {
    test(`${section.name}: no text is too pale to read`, async ({ page }) => {
      test.setTimeout(90_000)
      for (const { slug } of section.topics) {
        await page.goto(`/topics/${slug}/`)
        const { low, checked } = await page.evaluate(lowContrast)
        expect.soft(low, slug).toEqual([])
        expect(checked, slug).toBeGreaterThan(20)
      }
    })
  }
})
