import { test, expect } from '@playwright/test'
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
