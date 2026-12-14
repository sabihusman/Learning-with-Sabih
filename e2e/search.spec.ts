import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalize, prepare, queryTerms, search, snippet } from '../app/components/search/searchLogic'
import { mdxToSections, plainText } from '../app/components/search/buildIndex'
import { TOPICS } from '../app/topicList'

// Site search: the index the build writes, the matching, and the dialog.

const OUT = join(process.cwd(), 'out')
const builtIndex = () => JSON.parse(readFileSync(join(OUT, 'search-index.json'), 'utf8'))

test.describe('index', () => {
  test('page source becomes sections with the ids rehype-slug gives', () => {
    const src = [
      "import X from '@/app/components/X'",
      '',
      'export const metadata = {',
      "  title: 'T',",
      '}',
      '',
      '# A title',
      '',
      'Intro with **bold**, `code` and a [link](/topics/x/).',
      '',
      '## Why `super()` runs first',
      '',
      '<X />',
      '',
      '- a list item',
      '',
      '```java',
      'super(name);',
      '```',
      '',
      '## Summary',
      'Done.',
    ].join('\n')
    expect(mdxToSections(src)).toEqual([
      { heading: 'A title', id: 'a-title', text: 'Intro with bold, code and a link.' },
      { heading: 'Why super() runs first', id: 'why-super-runs-first', text: 'a list item super(name);' },
      { heading: 'Summary', id: 'summary', text: 'Done.' },
    ])
    expect(plainText('*italic* and **bold**')).toBe('italic and bold')
  })

  test('the built index covers every topic, and every section id is a real anchor on its page', () => {
    const index = builtIndex()
    expect(index.topics.map((t: { slug: string }) => t.slug)).toEqual(TOPICS.map((t) => t.slug))
    let sections = 0
    for (const topic of index.topics) {
      const html = readFileSync(join(OUT, 'topics', topic.slug, 'index.html'), 'utf8')
      expect(topic.sections.length).toBeGreaterThan(1)
      for (const s of topic.sections) {
        sections += 1
        expect(html, `${topic.slug}#${s.id}`).toContain(`id="${s.id}"`)
        expect(s.text).not.toMatch(/^import |export const|<[A-Z][a-zA-Z]+ |\]\(|```/)
      }
    }
    expect(sections).toBeGreaterThan(400)
  })
})

test.describe('matching', () => {
  const rows = prepare({
    topics: [
      { slug: 'a', title: 'Hash Tables', chapter: 'C', sections: [{ heading: 'Hash Tables', id: 'hash-tables', text: 'A hash table stores keys.' }, { heading: 'Collisions', id: 'collisions', text: 'Two keys can land in one bucket.' }] },
      { slug: 'b', title: 'Caching', chapter: 'C', sections: [{ heading: 'Caching', id: 'caching', text: 'LRU evicts the least recently used key.' }] },
    ],
  })

  test('every word must match; title and heading matches rank first', () => {
    expect(search(rows, 'keys').map((r) => r.slug + '#' + r.id)).toEqual(['a#hash-tables', 'a#collisions'])
    expect(search(rows, 'key bucket').map((r) => r.id)).toEqual(['collisions'])
    expect(search(rows, 'hash')[0].id).toBe('hash-tables')
    expect(search(rows, 'lru')[0].slug).toBe('b')
    expect(search(rows, 'zebra')).toEqual([])
    expect(search(rows, '   ')).toEqual([])
  })

  test('case, accents and punctuation are ignored', () => {
    expect(normalize('López, SUPER()!')).toBe('lopez super')
    expect(queryTerms('Hash  hash TABLE')).toEqual(['hash', 'table'])
  })

  test('the snippet marks every match and says when it is cut', () => {
    const s = snippet('The quick brown fox jumps over the lazy dog. '.repeat(10), 'fox dog', 60)
    expect(s.parts.filter((p) => p.match).map((p) => p.text.toLowerCase())).toContain('fox')
    expect(s.after).toBe(true)
    expect(s.parts.map((p) => p.text).join('').length).toBeLessThanOrEqual(60)
  })
})

test.describe('dialog', () => {
  test('the index downloads only when search opens; Enter goes to the first result', async ({ page }) => {
    const fetched: string[] = []
    page.on('request', (r) => {
      if (r.url().includes('search-index.json')) fetched.push(r.url())
    })
    await page.goto('/topics/attention/')
    await expect(page.getByTestId('search-button')).toBeVisible()
    await page.waitForLoadState('load')
    expect(fetched).toHaveLength(0)

    // the "/" shortcut is attached once the page has hydrated, so retry until it opens
    const dialog = page.getByTestId('search-dialog')
    await expect(async () => {
      await page.locator('body').press('/')
      await expect(dialog).toBeVisible({ timeout: 500 })
    }).toPass()
    const input = dialog.getByRole('searchbox', { name: 'Search topics' })
    await expect(input).toBeFocused()
    await input.fill('leftmost prefix')
    await expect(dialog.getByRole('status')).toHaveText('1 result')
    expect(fetched).toHaveLength(1)
    await input.press('Enter')
    await expect(page).toHaveURL(/\/topics\/indexes\/#the-leftmost-prefix-rule$/)
    await expect(dialog).toBeHidden()
  })

  test('no match says so; Escape closes and "/" in a text field does not open it', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('search-button').click()
    const dialog = page.getByTestId('search-dialog')
    const input = dialog.getByRole('searchbox', { name: 'Search topics' })
    await input.fill('qzxwv')
    await expect(dialog.getByRole('status')).toHaveText('Nothing matches "qzxwv".')
    await input.fill('a/b')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })
})
