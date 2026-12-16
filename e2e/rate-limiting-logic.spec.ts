import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { admitRequests, initialBucket, stepBucket } from '../app/components/rateLimitingData'

test.describe('token bucket', () => {
  test('a burst spends only available tokens without advancing time', () => {
    const full = initialBucket(4)
    const burst = admitRequests(full, 7)

    expect(burst).toEqual({ tick: 0, tokens: 0, allowed: 4, limited: 3, retryAfterSeconds: 1 })
    expect(full.tokens).toBe(4)
    expect(admitRequests(burst, 1)).toMatchObject({ tick: 0, tokens: 0, allowed: 0, limited: 1 })
  })

  test('a tick refills before handling requests and clears the previous retry delay', () => {
    const empty = admitRequests(initialBucket(4), 7)
    const next = stepBucket(empty, 4, 2, 1)

    expect(next).toEqual({ tick: 1, tokens: 1, allowed: 1, limited: 0, retryAfterSeconds: null })
  })

  test('unused refill cannot raise the balance above the bucket size', () => {
    const bucket = admitRequests(initialBucket(4), 1)

    expect(stepBucket(bucket, 4, 3, 0)).toMatchObject({ tick: 1, tokens: 4, allowed: 0, limited: 0 })
  })

  test('changing controls keeps the seeded traffic the same', () => {
    const requestCounts = (capacity: number, refillRate: number) => {
      let bucket = initialBucket(capacity)
      return Array.from({ length: 20 }, () => {
        bucket = stepBucket(bucket, capacity, refillRate)
        return bucket.allowed + bucket.limited
      })
    }

    const baseline = requestCounts(4, 1)
    expect(requestCounts(8, 3)).toEqual(baseline)
    expect(new Set(baseline).size).toBeGreaterThan(1)
  })
})

test.describe('rate limiting figure', () => {
  test('matches the page prediction and shows when the bucket can admit again', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 })
    const { fig, step } = await openFigure(page, '/topics/rate-limiting/', 0)

    await expect(readoutValue(page, 'tokens')).toHaveText('6 of 6')
    await fig.getByRole('button', { name: 'Burst', exact: true }).click()
    await expect(readoutValue(page, 'tick')).toHaveText('0')
    await expect(readoutValue(page, 'allowed')).toHaveText('6')
    await expect(readoutValue(page, '429 Too Many Requests')).toHaveText('2')
    await expect(readoutValue(page, 'Retry-After')).toHaveText('1')

    await step.click()
    await expect(readoutValue(page, 'tick')).toHaveText('1')
    await expect(readoutValue(page, 'tokens')).toHaveText('0 of 6')
    await expect(readoutValue(page, 'allowed')).toHaveText('2')
    await expect(readoutValue(page, '429 Too Many Requests')).toHaveText('3')
    await expect(readoutValue(page, 'Retry-After')).toHaveText('1')
  })

  test('keyboard controls and the result fit at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const { fig, step } = await openFigure(page, '/topics/rate-limiting/', 0)
    const capacity = fig.getByRole('slider', { name: 'Bucket size' })
    const refill = fig.getByRole('slider', { name: 'Refill rate' })

    await capacity.press('End')
    await expect(capacity).toHaveValue('12')
    await refill.press('End')
    await expect(refill).toHaveValue('6')
    await expect(readoutValue(page, 'tokens')).toHaveText('12 of 12')

    await fig.getByRole('button', { name: 'Burst', exact: true }).click()
    await expect(readoutValue(page, 'tokens')).toHaveText('4 of 12')
    await expect(readoutValue(page, '429 Too Many Requests')).toHaveText('0')
    await expect(readoutValue(page, 'Retry-After')).toHaveText('none')
    await step.click()
    await expect(readoutValue(page, 'tokens')).toHaveText('5 of 12')

    await expect.poll(() => page.evaluate(() => (
      document.documentElement.scrollWidth - document.documentElement.clientWidth
    ))).toBeLessThanOrEqual(1)
  })
})
