import { test, expect } from '@playwright/test'
import {
  NEW_IP,
  OLD_IP,
  PROP_CHANGE_AT,
  PROP_MINUTES,
  PROP_TTLS,
  propagation,
  switchMinute,
} from '../app/components/dnsData'

// Pure-logic checks for the DNS propagation figure (item 43), then figure checks.

test.describe('dns propagation logic', () => {
  test('the switch minutes and old-answer counts the page quotes', () => {
    expect([switchMinute(10, 'A'), switchMinute(10, 'B')]).toEqual([10, 13])
    expect([switchMinute(5, 'A'), switchMinute(5, 'B')]).toEqual([5, 8])
    expect([switchMinute(20, 'A'), switchMinute(20, 'B')]).toEqual([20, 23])
    expect(propagation(10)[PROP_MINUTES].stale).toEqual({ A: 6, B: 9 })
    expect(propagation(5)[PROP_MINUTES].stale).toEqual({ A: 1, B: 4 })
    // with a 10 minute TTL the two resolvers disagree at minutes 10, 11 and 12
    const disagree = propagation(10)
      .filter((f) => f.resolvers.A.answer && f.resolvers.B.answer && f.resolvers.A.answer !== f.resolvers.B.answer)
      .map((f) => f.t)
    expect(disagree).toEqual([10, 11, 12])
  })

  test('closed form: a resolver switches at its first fetch at or after the change', () => {
    for (const ttl of PROP_TTLS) {
      for (const [id, firstAsk] of [['A', 0], ['B', 3]] as const) {
        // fetches happen at firstAsk, firstAsk + ttl, firstAsk + 2 ttl, ...
        let fetch = firstAsk
        while (fetch < PROP_CHANGE_AT) fetch += ttl
        expect(switchMinute(ttl, id)).toBe(fetch)
        // old answers after the change: from the change until that fetch
        expect(propagation(ttl)[PROP_MINUTES].stale[id]).toBe(fetch - PROP_CHANGE_AT)
        // never longer than one TTL
        expect(fetch - PROP_CHANGE_AT).toBeLessThan(ttl)
      }
    }
  })

  test('a resolver never answers with an address the record has not held, and never goes back', () => {
    for (const ttl of PROP_TTLS) {
      const frames = propagation(ttl)
      expect(frames).toHaveLength(PROP_MINUTES + 1)
      for (const id of ['A', 'B'] as const) {
        const answers = frames.map((f) => f.resolvers[id].answer).filter(Boolean)
        const firstNew = answers.indexOf(NEW_IP)
        expect(answers.slice(0, firstNew).every((a) => a === OLD_IP)).toBe(true)
        expect(answers.slice(firstNew).every((a) => a === NEW_IP)).toBe(true)
      }
      for (const f of frames) expect(f.auth).toBe(f.t >= PROP_CHANGE_AT ? NEW_IP : OLD_IP)
      // everyone agrees with the record by the end
      const end = frames[PROP_MINUTES]
      expect([end.resolvers.A.answer, end.resolvers.B.answer]).toEqual([NEW_IP, NEW_IP])
    }
  })
})

test.describe('dns propagation figure', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/dns/')
  })

  test('TTL 10: A switches at minute 10 and B at 13', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    const step = fig.getByRole('button', { name: 'Step', exact: true })
    for (let i = 0; i < 4; i += 1) await step.click()
    await expect(fig).toContainText('Minute 4: the owner changes the record to .99')
    for (let i = 0; i < 6; i += 1) await step.click()
    await expect(fig).toContainText("Minute 10: resolver A's copy has expired")
    await expect(fig.locator('g[data-row="A"] g[data-cell="new"]')).toHaveCount(1)
    await expect(fig.locator('g[data-row="B"] g[data-cell="new"]')).toHaveCount(0)
    for (let i = 0; i < 3; i += 1) await step.click()
    await expect(fig.locator('g[data-row="B"] g[data-cell="new"]')).toHaveCount(1)
    await expect(fig.locator('g[data-row="B"] g[data-cell="old"]')).toHaveCount(10) // minutes 3 to 12
  })

  test('TTL 5 switches sooner', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    await fig.getByRole('button', { name: '5 min' }).click()
    for (let i = 0; i < 8; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig.locator('g[data-row="A"] g[data-cell="new"]')).toHaveCount(4) // minutes 5 to 8
    await expect(fig.locator('g[data-row="B"] g[data-cell="new"]')).toHaveCount(1)
  })
})
