import { test, expect } from '@playwright/test'
import {
  COIN_SETS,
  buildMemo,
  buildNaive,
  callCounts,
  coinChangeFrames,
  fibTable,
  fibValue,
  greedyCoins,
  traceCoins,
} from '../app/components/dpData'

// Pure-logic checks for the Dynamic Programming figures (item 37), then figure checks.
// Coin change is checked against an independent brute force over all coin multisets.

const lastOf = <T,>(xs: T[]) => xs[xs.length - 1]

// fewest coins by trying every count of every coin (independent of the table)
function bruteFewest(coins: number[], amount: number): number {
  let best = Infinity
  const rec = (i: number, left: number, used: number) => {
    if (left === 0) {
      best = Math.min(best, used)
      return
    }
    if (i === coins.length || used >= best) return
    for (let k = Math.floor(left / coins[i]); k >= 0; k -= 1) rec(i + 1, left - k * coins[i], used + k)
  }
  rec(0, amount, 0)
  return best
}

test.describe('dp logic', () => {
  test('call counts the page quotes', () => {
    const naive6 = callCounts(buildNaive(6))
    const memo6 = callCounts(buildMemo(6))
    expect(naive6.calls).toBe(25)
    expect(memo6).toMatchObject({ calls: 11, compute: 5, base: 3, cached: 3, depth: 6 })
    expect(callCounts(buildNaive(7)).calls).toBe(41)
    expect(callCounts(buildMemo(7)).calls).toBe(13)
    for (let n = 2; n <= 12; n += 1) {
      expect(callCounts(buildNaive(n)).calls).toBe(2 * fibValue(n + 1) - 1)
      expect(callCounts(buildMemo(n))).toMatchObject({ calls: 2 * n - 1, compute: n - 1, cached: Math.max(0, n - 3), depth: n })
    }
  })

  test('the table fills fib(0..n) in order with n - 1 additions', () => {
    const frames = fibTable(6)
    expect(lastOf(frames).cells).toEqual([0, 1, 1, 2, 3, 5, 8])
    expect(lastOf(frames).additions).toBe(5)
    expect(frames[5].from).toEqual([3, 2])
    for (let n = 0; n <= 20; n += 1) expect(lastOf(fibTable(n)).cells[n]).toBe(fibValue(n))
  })

  test('coin change matches brute force, and the traced coins sum to the amount', () => {
    for (const coins of [COIN_SETS.odd, COIN_SETS.us, [2, 5], [1, 7, 10]]) {
      for (let a = 0; a <= 30; a += 1) {
        const f = lastOf(coinChangeFrames(coins, a))
        const brute = bruteFewest(coins, a)
        expect(f.best[a]).toBe(brute)
        if (brute !== Infinity) {
          const used = traceCoins(f.choice, a)
          expect(used.reduce((s, c) => s + c, 0)).toBe(a)
          expect(used).toHaveLength(brute)
        }
      }
    }
  })

  test('largest-coin-first: fails at 6, 10 and 14 for 1, 3, 4; never for US coins up to 100', () => {
    const odd: number[] = []
    for (let a = 1; a <= 15; a += 1) if (greedyCoins(COIN_SETS.odd, a)!.length !== bruteFewest(COIN_SETS.odd, a)) odd.push(a)
    expect(odd).toEqual([6, 10, 14])
    expect(greedyCoins(COIN_SETS.odd, 6)).toEqual([4, 1, 1])
    expect(traceCoins(lastOf(coinChangeFrames(COIN_SETS.odd, 6)).choice, 6)).toEqual([3, 3])
    for (let a = 1; a <= 100; a += 1) expect(greedyCoins(COIN_SETS.us, a)!.length).toBe(bruteFewest(COIN_SETS.us, a))
  })

  test('best(2) feeds best(3), best(5) and best(6) for coins 1, 3, 4', () => {
    const frames = coinChangeFrames(COIN_SETS.odd, 6)
    for (const a of [3, 5, 6]) expect(frames[a].candidates.map((c) => c.from)).toContain(2)
  })

  test('the stairs recurrence in dp-5 counts 1, 2, 3, 5', () => {
    const ways = (n: number): number => (n <= 1 ? 1 : ways(n - 1) + ways(n - 2))
    expect([1, 2, 3, 4].map(ways)).toEqual([1, 2, 3, 5])
  })
})

test.describe('dp figures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/dynamic-programming/')
  })

  test('table mode fills fib(0) to fib(6)', async ({ page }) => {
    const fig = page.locator('figure').first()
    await fig.getByRole('button', { name: 'Table', exact: true }).click()
    for (let i = 0; i < 7; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig).toContainText('fib(6) = fib(5) + fib(4) = 5 + 3 = 8.')
    await expect(fig.locator('g[data-cell]')).toHaveCount(7)
  })

  test('coin change for 6 finds 3 + 3 against 4 + 1 + 1', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    for (let i = 0; i < 6; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig).toContainText('Answer: 3 + 3. Largest coin first: 4 + 1 + 1.')
    await expect(fig.locator('g[data-state="path"]')).toHaveCount(3)
  })
})
