import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { SECTIONS } from '../app/topicList'

// A screen reader can jump to the main content, and a keyboard can reach everything that
// scrolls (#415).

test('every page has exactly one main area', () => {
  const html = (...path: string[]) => readFileSync(join('out', ...path, 'index.html'), 'utf8')
  const folders = (name: string) => readdirSync(join('out', name), { withFileTypes: true }).filter((d) => d.isDirectory())
  const pages = ['topics', 'chapters'].flatMap((name) => folders(name).map((d) => [name, d.name])).concat([[]])
  expect(pages.length).toBeGreaterThan(95)
  for (const path of pages) expect(html(...path).match(/<main[\s>]/g), path.join('/')).toHaveLength(1)
})

// Runs in the page. Counts what scrolls, and lists what a keyboard cannot land on.
function scrollAreas() {
  const canScroll = (el: Element) => {
    const { overflowX, overflowY } = getComputedStyle(el)
    return (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(overflowX)) || (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(overflowY))
  }
  const areas = [...document.querySelectorAll<HTMLElement>('main *')].filter(canScroll)
  const stop = (el: HTMLElement) => el.hasAttribute('tabindex') && el.tabIndex >= 0
  // a stop inside something hidden from screen readers would be a stop with nothing to say
  const reachable = (el: HTMLElement) => (stop(el) && !el.closest('[aria-hidden="true"]')) || [...el.querySelectorAll<HTMLElement>('a[href], button:enabled, input:enabled, select:enabled, [tabindex]')].some((e) => e.tabIndex >= 0)
  return { count: areas.length, missed: areas.filter((el) => !reachable(el)).map((el) => `${el.tagName} ${el.className}`) }
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 800 }, contextOptions: { reducedMotion: 'reduce' } })
  for (const section of SECTIONS) {
    test(`${section.name}: everything that scrolls can be reached`, async ({ page }) => {
      test.setTimeout(120_000)
      let count = 0
      for (const { slug } of section.topics) {
        await page.goto(`/topics/${slug}/`)
        await expect.poll(async () => (await page.evaluate(scrollAreas)).missed, { message: slug }).toEqual([])
        count += (await page.evaluate(scrollAreas)).count
      }
      expect(count).toBeGreaterThan(0)
    })
  }
})

const code = (page: Page) => page.locator('article > pre').first()

test('a code box is a stop only while it scrolls, and the arrow keys move it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/topics/generics/')
  await page.setViewportSize({ width: 375, height: 800 })
  await expect(code(page)).toHaveAttribute('tabindex', '0')
  await expect(code(page)).toHaveAttribute('role', 'group')
  await expect(code(page)).toHaveAccessibleName('Scrollable area')
  await code(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => code(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  await page.setViewportSize({ width: 1280, height: 800 })
  for (const name of ['tabindex', 'role', 'aria-label', 'data-scroll-area']) await expect(code(page)).not.toHaveAttribute(name)
})

test('a list that scrolls stays a list, and keeps its own name', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/topics/exceptions/')
  const program = page.getByRole('list', { name: 'The program' })
  await expect(program).toHaveAttribute('tabindex', '0')
  await expect(program).not.toHaveAttribute('role')
})

test('a scrolling area that is added later becomes a stop', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/topics/generics/')
  // the page is running once its own code box is a stop; anything added earlier would be removed
  await expect(code(page)).toHaveAttribute('tabindex', '0')
  await page.locator('article').evaluate((el) => el.insertAdjacentHTML('beforeend', `<pre id="late">${'wide '.repeat(60)}</pre>`))
  await expect(page.locator('#late')).toHaveAttribute('tabindex', '0')
})
