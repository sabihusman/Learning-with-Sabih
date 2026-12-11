import { test, expect } from '@playwright/test'
import { openFigure, clickTimes } from './util'
import { INSTRUCTIONS, K_CHOICES, KB, QUERIES, TOP_K, assemblePrompt, countTokens, ranked, retrievedIds } from '../app/components/ragData'

// Pure-logic checks for the RAG figure (item 44), then figure checks.

const byId = (id: string) => QUERIES.find((q) => q.id === id)!

test.describe('rag logic', () => {
  test('the assembled prompt is exactly instructions, numbered context, and the question', () => {
    const p = assemblePrompt(byId('voice'), 2)
    expect(p.text).toBe(
      [
        INSTRUCTIONS,
        '',
        'Context:',
        '[1] Voice control for the R2 was added in firmware 3.4, used through the Nimbus app.',
        '[2] The R2 maps your home with lidar and can store up to 5 separate floor plans.',
        '',
        'Question: Which firmware added voice control to the R2?',
      ].join('\n'),
    )
  })

  test('token counts the page quotes: 76 at two chunks (21 + 44 + 11), 113 at four', () => {
    expect(assemblePrompt(byId('voice'), 2).tokens).toEqual({ instructions: 21, context: 44, question: 11, total: 76 })
    expect(assemblePrompt(byId('voice'), 4).tokens.total).toBe(113)
    // the third and fourth chunks for that question are the battery and support-hours chunks
    expect(retrievedIds(byId('voice'), 4).slice(2)).toEqual(['c2', 'c6'])
  })

  test('the parts always sum to a count of the whole prompt, and more chunks never cost fewer tokens', () => {
    for (const q of QUERIES) {
      let previous = 0
      for (const k of K_CHOICES) {
        const p = assemblePrompt(q, k)
        expect(p.tokens.total).toBe(countTokens(p.text))
        expect(p.chunks).toHaveLength(k)
        expect(p.tokens.total).toBeGreaterThan(previous)
        previous = p.tokens.total
        // instructions and question do not depend on k
        expect(p.tokens.instructions).toBe(countTokens(INSTRUCTIONS))
      }
    }
  })

  test('the token rule: words, numbers and punctuation marks each count once', () => {
    expect(countTokens('')).toBe(0)
    expect(countTokens('firmware 3.4, used')).toBe(6) // firmware 3 . 4 , used
    expect(countTokens("R2's battery")).toBe(4) // R2 ' s battery
  })

  test('retrieval takes the k highest scores, in order', () => {
    for (const q of QUERIES) {
      const scores = ranked(q).map((c) => c.score)
      expect(scores).toEqual([...scores].sort((a, b) => b - a))
      expect(ranked(q)).toHaveLength(KB.length)
      expect(retrievedIds(q)).toEqual(ranked(q).slice(0, TOP_K).map((c) => c.id))
    }
  })

  test('the Alexa question: its top chunk is the voice-control chunk at 0.62, and no chunk mentions Alexa', () => {
    const q = byId('alexa')
    expect(q.answerable).toBe(false)
    expect(ranked(q)[0]).toMatchObject({ id: 'c4', score: 0.62 })
    expect(KB.some((c) => /alexa/i.test(c.text))).toBe(false)
    // every other question's answer really is in its top chunk
    const fact: Record<string, string> = { voice: '3.4', battery: '180 minutes', returns: '30 days', founded: '2021' }
    for (const [id, needle] of Object.entries(fact)) expect(ranked(byId(id))[0].text).toContain(needle)
  })
})

test.describe('rag figure', () => {
  test('the prompt panel shows the assembled prompt and its token count, which follows the chunk control', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/rag/')
    const advance = fig.getByRole('button', { name: /^Step:/ })
    await clickTimes(advance, 2)
    const panel = fig.locator('[data-panel="prompt"]')
    await expect(panel).toContainText('76 tokens: instructions 21, context 44, question 11')
    await expect(panel).toContainText('Answer the question using only the context below.')
    await expect(panel).toContainText('[2] The R2 maps your home with lidar')
    await fig.getByRole('group', { name: 'Chunks to retrieve' }).getByRole('button', { name: '4' }).click()
    await expect(panel).toContainText('113 tokens')
    await expect(panel).toContainText('[4] Nimbus support is open')
  })

  test('the Alexa question ends with the model saying the context has no answer', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/rag/')
    await fig.getByRole('button', { name: 'Does the R2 work with Alexa?' }).click()
    await clickTimes(fig.getByRole('button', { name: /^Step:/ }), 3)
    await expect(fig).toContainText('says the context has no answer')
    await expect(fig).toContainText('The context does not say.')
  })
})
