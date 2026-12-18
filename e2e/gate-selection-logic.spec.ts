import { expect, test } from '@playwright/test'

const sharedSpecs = ['heading-anchors', 'nav', 'search', 'smoke', 'sources', 'topic-order']

test('a Union-Find page change selects its logic spec and the shared specs', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  // The gate scans spec source for literal topic paths. Keep this spec out of that match.
  const topicPage = ['app/topics', 'union-find', 'page.mdx'].join('/')
  const { specs, runAll } = targetedSpecs([topicPage])

  expect(specs).toEqual(expect.arrayContaining([...sharedSpecs, 'union-find-logic']))
  expect(runAll).toBe(false)
})

test('a package.json change selects the full suite', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  expect(targetedSpecs(['package.json']).runAll).toBe(true)
})

test('topic slugs contain only lowercase letters, digits and hyphens', async () => {
  const { loadTopics } = await import('../scripts/gate.mjs')
  const topics = loadTopics()

  expect(topics.length).toBeGreaterThan(0)
  for (const { slug } of topics) {
    expect(slug).toMatch(/^[a-z0-9-]+$/)
    expect(slug).not.toContain('\r')
  }
})

test('an INDEX change selects exactly the shared specs', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  expect(targetedSpecs(['docs/INDEX.md']).specs.sort()).toEqual(sharedSpecs)
})
