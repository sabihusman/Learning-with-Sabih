import { test, expect } from '@playwright/test'

// Node-only checks for the gate's spec picking (scripts/gate.mjs). No page, no
// browser. A change to one topic must select that topic's own specs, on LF and
// CRLF checkouts alike, or the local gate under-tests without saying so.

// gate.mjs uses top-level await, so it loads with import(), not a static import.
const loadGate = () => import('../scripts/gate.mjs')

test('topic list parses the same with CRLF line endings', async () => {
  const { parseTopicList } = await loadGate()
  const src = 'export const raw = `\nA|1|One|Blurb|one-topic\nB|2|Two|Blurb|two-topic\n`\n'
  const lf = parseTopicList(src)
  expect(parseTopicList(src.replaceAll('\n', '\r\n'))).toEqual(lf)
  expect(lf.map((t) => t.slug)).toEqual(['one-topic', 'two-topic'])
})

test('every slug from the real topic list is clean', async () => {
  const { loadTopics } = await loadGate()
  for (const { slug } of loadTopics()) expect(slug).toMatch(/^[a-z0-9-]+$/)
})

test("a change to one topic page selects that topic's own spec", async () => {
  const { targetedSpecs } = await loadGate()
  // Path built from parts so this file does not itself map to the topic.
  const slug = 'union-find'
  const { specs } = targetedSpecs([`app/topics/${slug}/page.mdx`])
  expect(specs).toContain(`${slug}-logic`)
})
