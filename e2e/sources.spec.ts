import { test, expect } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { idHref, idLabel } from '../app/components/sources/TopicSources'
import { SOURCES } from '../app/components/sources/registry'

// The Sources line under every topic (D8): data checks, then the rendered line.

const DIR = join(process.cwd(), 'content', 'sources')
const read = (slug: string) => JSON.parse(readFileSync(join(DIR, `${slug}.json`), 'utf8'))

test('every topic has a sources file, and the registry holds exactly those files', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort()
  expect(files).toHaveLength(91)
  expect(Object.keys(SOURCES).sort()).toEqual(files)
})

test('no topic lists more than 8 sources, and every web address is https', () => {
  for (const [slug, data] of Object.entries(SOURCES)) {
    const list = (data as { sources: { id?: { kind: string; value: string } }[] }).sources
    expect(list.length, slug).toBeLessThanOrEqual(8)
    for (const s of list) if (s.id?.kind === 'web') expect(new URL(s.id.value).protocol, slug).toBe('https:')
  }
})

test('identifiers link to doi.org, arxiv.org, the RFC Editor and official documentation', () => {
  expect(idHref({ kind: 'doi', value: '10.1145/362384.362685' })).toBe('https://doi.org/10.1145/362384.362685')
  expect(idHref({ kind: 'arxiv', value: '1706.03762' })).toBe('https://arxiv.org/abs/1706.03762')
  expect(idHref({ kind: 'rfc', value: '1034' })).toBe('https://www.rfc-editor.org/rfc/rfc1034')
  expect(idHref(undefined)).toBeNull()
  const web = { kind: 'web', value: 'https://www.postgresql.org/docs/current/mvcc.html' }
  expect([idHref(web), idLabel(web)]).toEqual([web.value, 'postgresql.org'])
  expect([idLabel({ kind: 'arxiv', value: '1706.03762' }), idLabel({ kind: 'rfc', value: '791' })]).toEqual(['arXiv:1706.03762', 'RFC 791'])
})

test('a topic page shows its sources, with only the identifiers linked', async ({ page }) => {
  const data = read('indexes')
  await page.goto('/topics/indexes/')
  const block = page.getByTestId('topic-sources')
  await expect(block).toBeVisible()
  await expect(block.getByText('Sources', { exact: true }).first()).toBeVisible()
  const wide = block.locator('div ol li')
  await expect(wide).toHaveCount(data.sources.length)
  await expect(wide.first()).toContainText('Bayer, R., & McCreight, E. M. (1972).')
  await expect(wide.first()).toContainText('Organization and Maintenance of Large Ordered Indexes')
  const links = block.locator('div a')
  await expect(links).toHaveCount(data.sources.filter((s: { id?: unknown }) => s.id).length)
  await expect(links.first()).toHaveAttribute('href', 'https://doi.org/10.1007/BF00288683')
  // it sits above the footer row
  const sourcesBox = await block.boundingBox()
  const navBox = await page.locator('nav[aria-label="Topic navigation"]').boundingBox()
  expect(sourcesBox!.y).toBeLessThan(navBox!.y)
})

test('the validator rejects a web address that is not https, no sources, and more than 8', () => {
  const root = mkdtempSync(join(tmpdir(), 'lws-validate-'))
  try {
    for (const dir of ['app', 'content', 'scripts']) cpSync(join(process.cwd(), dir), join(root, dir), { recursive: true })
    const file = join(root, 'content', 'sources', 'inheritance.json')
    const good = read('inheritance')
    const one = { authors: 'A', title: 'T' }
    const run = (sources: unknown[]) => {
      writeFileSync(file, JSON.stringify({ ...good, sources }))
      const r = spawnSync(process.execPath, [join(root, 'scripts', 'validate-content.mjs')], { encoding: 'utf8' })
      return { ok: r.status === 0, out: r.stdout + r.stderr }
    }
    expect(run(Array(8).fill(one)).ok).toBe(true)
    expect(run([]).out).toContain('has 0 sources, expected 1 to 8')
    expect(run(Array(9).fill(one)).out).toContain('has 9 sources, expected 1 to 8')
    const http = run([{ ...one, id: { kind: 'web', value: 'http://example.com/' } }])
    expect(http.ok).toBe(false)
    expect(http.out).toContain('is not in the expected form')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('official documentation is linked by site name', async ({ page }) => {
  await page.goto('/topics/inheritance/')
  const link = page.getByTestId('topic-sources').locator('div a', { hasText: 'docs.oracle.com' })
  await expect(link).toHaveCount(1)
  await expect(link).toHaveAttribute('href', 'https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html')
})

test('a textbook-only topic is labelled Further reading', async ({ page }) => {
  expect(read('tensors').label).toBe('Further reading')
  await page.goto('/topics/tensors/')
  await expect(page.getByTestId('topic-sources').getByText('Further reading', { exact: true }).first()).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 800 } })
  test('the list is in a closed disclosure that opens', async ({ page }) => {
    await page.goto('/topics/dns/')
    const details = page.getByTestId('topic-sources').locator('details')
    await expect(details).toBeVisible()
    await expect(details).not.toHaveAttribute('open', '')
    await expect(details.locator('summary')).toHaveText('Sources (8)')
    await details.locator('summary').click()
    await expect(details.locator('li')).toHaveCount(8)
    await expect(details.locator('li').nth(1)).toContainText('RFC 1035')
  })
})
