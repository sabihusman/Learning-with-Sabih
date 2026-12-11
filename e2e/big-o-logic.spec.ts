import { test, expect } from '@playwright/test'
import { DEFAULT_N, LANES, N_MAX, canDouble, doublingFactors, fibCalls } from '../app/components/bigOData'

// Pure-logic checks for the Big-O figure (item 38), then figure checks.

const OPS_PER_SECOND = 2e9
const AGE_OF_UNIVERSE_S = 13.8e9 * 3.15e7

// independent count of naive Fibonacci calls, by actually recursing
function countCalls(n: number): number {
  return n <= 1 ? 1 : 1 + countCalls(n - 1) + countCalls(n - 2)
}

test.describe('big-o logic', () => {
  test('fibCalls equals a real recursive call count', () => {
    for (let n = 0; n <= 24; n += 1) expect(fibCalls(n)).toBe(countCalls(n))
    expect(fibCalls(20)).toBe(21891)
    expect(fibCalls(40)).toBe(331160281)
  })

  test('the doubling factors the page quotes at n = 20', () => {
    const f = doublingFactors(DEFAULT_N)
    expect(f['O(1)']).toBe(1)
    expect(f['O(log n)'].toFixed(2)).toBe('1.23')
    expect(f['O(n)']).toBe(2)
    expect(f['O(n log n)'].toFixed(2)).toBe('2.46')
    expect(f['O(n^2)']).toBe(4)
    expect(Math.round(f['O(2^n)'])).toBe(15128)
    // 40 to 80: about 229 million
    expect(Math.round(doublingFactors(40)['O(2^n)'] / 1e6)).toBe(229)
  })

  test('doubling: log adds exactly one step, n log n tends to 2, exponential keeps growing', () => {
    for (const n of [2, 8, 20, 64]) {
      expect(Math.log2(2 * n) - Math.log2(n)).toBeCloseTo(1, 10)
      expect(doublingFactors(n)['O(n^2)']).toBe(4)
      expect(doublingFactors(n)['O(n)']).toBe(2)
    }
    expect(doublingFactors(64)['O(n log n)']).toBeLessThan(doublingFactors(20)['O(n log n)'])
    expect(doublingFactors(64)['O(n log n)']).toBeGreaterThan(2)
    expect(doublingFactors(30)['O(2^n)']).toBeGreaterThan(doublingFactors(20)['O(2^n)'])
  })

  test('naive Fibonacci passes the age of the universe at n = 129, before 130', () => {
    const seconds = (n: number) => fibCalls(n) / OPS_PER_SECOND
    expect(seconds(128)).toBeLessThan(AGE_OF_UNIVERSE_S)
    expect(seconds(129)).toBeGreaterThan(AGE_OF_UNIVERSE_S)
    expect(N_MAX).toBeGreaterThan(129)
  })

  test('space: constant for four lanes, n for merge sort and for the Fibonacci stack', () => {
    const at = Object.fromEntries(LANES.map((l) => [l.key, l.space(50)]))
    expect(at).toEqual({ 'O(1)': 1, 'O(log n)': 1, 'O(n)': 1, 'O(n log n)': 50, 'O(n^2)': 1, 'O(2^n)': 50 })
    // the Fibonacci stack really is n deep: the deepest chain is fib(n), fib(n-1), ..., fib(1)
    const depth = (n: number): number => (n <= 1 ? 1 : 1 + Math.max(depth(n - 1), depth(n - 2)))
    for (const n of [5, 12, 20]) expect(depth(n)).toBe(n)
  })

  test('Double n is allowed up to 70 and not beyond', () => {
    expect(canDouble(70)).toBe(true)
    expect(canDouble(71)).toBe(false)
  })
})

test.describe('big-o figure', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/big-o/')
  })

  test('the doubling panel at n = 20, then Double n moves to 40', async ({ page }) => {
    const fig = page.locator('figure').first()
    const panel = fig.locator('[data-panel="doubling"]')
    await expect(panel).toContainText('if n doubles from 20 to 40')
    await expect(panel.locator('[data-lane="O(n)"]')).toContainText('×2.00')
    await expect(panel.locator('[data-lane="O(n log n)"]')).toContainText('×2.46')
    await expect(panel.locator('[data-lane="O(log n)"]')).toContainText('×1.23')
    await expect(panel.locator('[data-lane="O(n^2)"]')).toContainText('×4.00')
    await expect(panel.locator('[data-lane="O(2^n)"]')).toContainText('×15.1K')
    await fig.getByRole('button', { name: 'Double n' }).click()
    await expect(panel).toContainText('if n doubles from 40 to 80')
    await fig.getByRole('button', { name: 'Double n' }).click()
    await expect(fig.getByRole('button', { name: 'Double n' })).toBeDisabled()
  })

  test('the space panel tracks n', async ({ page }) => {
    const fig = page.locator('figure').first()
    const space = fig.locator('[data-panel="space"]')
    await expect(space.locator('[data-lane="O(n log n)"]')).toContainText('20 units')
    await expect(space.locator('[data-lane="O(n^2)"]')).toContainText('1 unit')
    await expect(space.locator('[data-lane="O(2^n)"]')).toContainText('a call stack n deep')
  })
})
