import { test, expect } from '@playwright/test'
import { openFigure } from './util'
import { LENGTH_TREE, TREE, beamPick, beamSearch, completeSequences, greedyDecode, rankSequences, siblingSumsValid } from '../app/components/beamSearchData'

// Pure-logic checks for the length-bias figure (item 46), then figure checks.
// The original beam-search figure keeps its own spec, beam-search-logic.spec.ts.

const f3 = (x: number) => x.toFixed(3)

test.describe('length bias logic', () => {
  test('the length tree is a valid distribution over seven complete sequences', () => {
    expect(siblingSumsValid(LENGTH_TREE)).toBe(true)
    const all = completeSequences()
    expect(all).toHaveLength(7)
    expect(all.reduce((s, x) => s + x.prob, 0)).toBeCloseTo(1, 12)
    expect([...new Set(all.map((x) => x.length))].sort()).toEqual([2, 4, 5])
    for (const s of all) expect(s.tokens[s.tokens.length - 1]).toBe('.')
  })

  test('the scores the page quotes', () => {
    const by = Object.fromEntries(completeSequences().map((s) => [s.text, s]))
    expect([f3(by['rain .'].logProb), f3(by['fog .'].logProb), f3(by['rain with strong winds .'].logProb)]).toEqual(['-1.396', '-1.609', '-1.702'])
    expect([f3(by['rain with strong winds .'].perToken), f3(by['rain .'].perToken)]).toEqual(['-0.340', '-0.698'])
    // an independent product of the token probabilities
    expect(by['rain with strong winds .'].prob).toBeCloseTo(0.45 * 0.45 * 0.9, 12)
    expect(by['rain .'].prob).toBeCloseTo(0.45 * 0.55, 12)
  })

  test('total ranks the two-token sequences first; per token ranks the five-token one first', () => {
    const total = rankSequences('total')
    expect(total.slice(0, 3).map((s) => s.text)).toEqual(['rain .', 'fog .', 'rain with strong winds .'])
    expect(total.slice(0, 2).map((s) => s.length)).toEqual([2, 2])
    const per = rankSequences('perToken')
    expect(per.slice(0, 3).map((s) => s.text)).toEqual(['rain with strong winds .', 'sunny and warm .', 'rain .'])
    expect(per[0].length).toBe(5)
  })

  test('a longer sequence can never beat its own prefix on total log-probability', () => {
    // every sequence scores at or below the product of its first token alone
    for (const s of completeSequences()) {
      const first = LENGTH_TREE.children.find((c) => c.token === s.tokens[0])!
      expect(s.logProb).toBeLessThanOrEqual(Math.log(first.prob) + 1e-12)
    }
  })

  test('beam search on the length tree: width 2 returns a different sequence under each score', () => {
    expect(beamPick(1, 'total').text).toBe('rain .')
    expect(beamPick(1, 'perToken').text).toBe('rain .') // greedy keeps one sequence, so there is nothing to choose between
    expect(beamPick(2, 'total').text).toBe('rain .')
    expect(beamPick(2, 'perToken').text).toBe('rain with strong winds .')
    expect(beamSearch(LENGTH_TREE, 2).map((b) => b.tokens.join(' ')).sort()).toEqual(['rain .', 'rain with strong winds .'])
  })

  test('the change to beamSearch left the original figure untouched', () => {
    expect(f3(greedyDecode(TREE).logProb)).toBe('-3.074')
    expect(f3(beamSearch(TREE, 2)[0].logProb)).toBe('-1.261')
    expect(beamSearch(TREE, 2)[0].tokens).toEqual(['clear', 'and', 'warm'])
  })
})

test.describe('length bias figure', () => {
  test('switching the ranking moves the long sequence to the top', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/beam-search/', 1)
    const first = fig.locator('[data-rank="1"]')
    await expect(first).toHaveAttribute('data-seq', 'rain .')
    await expect(first).toContainText('-1.396')
    await fig.getByRole('button', { name: 'Per token (length-normalized)' }).click()
    await expect(first).toHaveAttribute('data-seq', 'rain with strong winds .')
    await expect(first).toContainText('-0.340')
    await expect(fig.locator('[data-rank="3"]')).toHaveAttribute('data-seq', 'rain .')
    await expect(fig).toContainText('a beam of 2 returns')
  })
})
