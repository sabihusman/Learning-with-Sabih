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

test('a hot file change selects the full suite and names the file', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  for (const file of ['app/topicList.js', 'app/components/sources/registry.js', '.github/workflows/e2e.yml']) {
    const picked = targetedSpecs([file])
    expect(picked.runAll).toBe(true)
    expect(picked.hot).toEqual([file])
  }
})

test('a tracked file that no area covers selects the full suite', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  const picked = targetedSpecs(['.gitignore'])
  expect(picked.runAll).toBe(true)
  expect(picked.unmapped).toEqual(['.gitignore'])
})

test('a one-topic change selects exactly that topic, its content spec and the shared specs', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  // Real files of the Rate Limiting topic (its figure and its assessment).
  const files = ['app/components/RateLimitingViz.jsx', 'content/assessments/rate-limiting.json']
  const picked = targetedSpecs(files)
  expect(picked.runAll).toBe(false)
  expect(picked.specs).toEqual([...sharedSpecs, 'assessment-logic', 'rate-limiting-logic'].sort())
})

test('deleting a tracked file that no area covers selects the full suite', async () => {
  const { targetedSpecs } = await import('../scripts/gate.mjs')

  // A topic change plus a deleted file outside every area.
  const files = ['app/components/RateLimitingViz.jsx', 'tools/removed-helper.mjs']
  const picked = targetedSpecs(files)
  expect(picked.runAll).toBe(true)
  expect(picked.unmapped).toEqual(['tools/removed-helper.mjs'])
})
