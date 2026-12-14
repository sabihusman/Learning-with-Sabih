import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Every prose heading on every topic page has an id (rehype-slug), ids are unique on a
// page, and jumping to one leaves it clear of the sticky top nav.

const OUT = join(process.cwd(), 'out', 'topics')

test('every h2 and h3 on every topic page has a unique id', () => {
  const slugs = readdirSync(OUT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  expect(slugs).toHaveLength(69)
  for (const slug of slugs) {
    const html = readFileSync(join(OUT, slug, 'index.html'), 'utf8')
    const article = html.slice(html.indexOf('<article'), html.indexOf('</article>'))
    // prose headings only: a figure's own title is an h3 rendered by the Figure component
    const heads = [...article.matchAll(/<h([23])([^>]*)>/g)].filter((m) => !/class="Figure_/.test(m[2]))
    const ids = heads.map((m) => /id="([^"]+)"/.exec(m[2])?.[1])
    expect(ids.every(Boolean), `${slug}: a heading without an id`).toBe(true)
    expect(new Set(ids).size, `${slug}: duplicate heading ids ${ids.join(', ')}`).toBe(ids.length)
  }
})

test('a jumped-to heading sits below the sticky nav', async ({ page }) => {
  await page.goto('/topics/hash-tables/')
  const id = await page.locator('article h2').first().getAttribute('id')
  await page.goto(`/topics/hash-tables/#${id}`)
  const navBottom = await page.locator('nav[class*="layout_nav"]').evaluate((el) => el.getBoundingClientRect().bottom)
  const headTop = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top)
  expect(headTop).toBeGreaterThanOrEqual(navBottom - 1)
})
