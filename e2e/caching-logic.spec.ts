import { test, expect } from '@playwright/test'
import { CAPACITY, HERD, STREAMS, WRITE_TICKS, herdTimeline, hitRate, simulate, writeTimeline } from '../app/components/cachingData'

// Pure-logic checks for the three Caching figures (item 39), then figure checks.
// The eviction simulator is compared with independent implementations: a Map-based
// LRU, and an exhaustive search over every possible eviction choice for the optimum.

const lastOf = <T,>(xs: T[]) => xs[xs.length - 1]

function lruHits(stream: string[], capacity: number): number {
  const map = new Map<string, true>()
  let hits = 0
  for (const k of stream) {
    if (map.has(k)) {
      hits += 1
      map.delete(k)
    } else if (map.size >= capacity) {
      map.delete(map.keys().next().value as string)
    }
    map.set(k, true)
  }
  return hits
}

// fewest misses achievable by ANY sequence of eviction choices
function minMisses(stream: string[], capacity: number): number {
  const rec = (i: number, cache: string[]): number => {
    if (i === stream.length) return 0
    const k = stream[i]
    if (cache.includes(k)) return rec(i + 1, cache)
    if (cache.length < capacity) return 1 + rec(i + 1, [...cache, k])
    return 1 + Math.min(...cache.map((victim) => rec(i + 1, [...cache.filter((x) => x !== victim), k])))
  }
  return rec(0, [])
}

test.describe('caching logic', () => {
  test('the hit counts the page quotes', () => {
    const run = (p: string, s: 'recency' | 'shift') => lastOf(simulate(p, STREAMS[s].keys))
    expect([run('lru', 'recency').hits, run('lfu', 'recency').hits, run('opt', 'recency').hits]).toEqual([6, 7, 7])
    expect([run('lru', 'shift').hits, run('lfu', 'shift').hits, run('opt', 'shift').hits]).toEqual([8, 3, 8])
    expect([hitRate(run('lru', 'recency')), hitRate(run('opt', 'recency'))]).toEqual([50, 58])
    expect([hitRate(run('lfu', 'shift')), hitRate(run('lru', 'shift'))]).toEqual([25, 67])
  })

  test('E evicts C under LRU and D under the optimal policy; all hold A, C, D beforehand', () => {
    for (const p of ['lru', 'lfu', 'opt']) {
      const before = simulate(p, STREAMS.recency.keys)[9]
      expect(before.slots.map((s) => s.key).sort()).toEqual(['A', 'C', 'D'])
    }
    expect(simulate('lru', STREAMS.recency.keys)[10]).toMatchObject({ key: 'E', evicted: 'C' })
    expect(simulate('opt', STREAMS.recency.keys)[10]).toMatchObject({ key: 'E', evicted: 'D' })
    expect(STREAMS.recency.keys[11]).toBe('C') // two steps after E
  })

  test('LRU matches an independent Map-based LRU on many streams', () => {
    let seed = 7
    const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32)
    for (let run = 0; run < 200; run += 1) {
      const stream = Array.from({ length: 30 }, () => 'ABCDEFG'[Math.floor(rand() * 7)])
      expect(lastOf(simulate('lru', stream)).hits).toBe(lruHits(stream, CAPACITY))
    }
  })

  test('the optimal policy reaches the true minimum number of misses', () => {
    for (const s of Object.values(STREAMS)) expect(lastOf(simulate('opt', s.keys)).misses).toBe(minMisses(s.keys, CAPACITY))
    let seed = 99
    const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32)
    for (let run = 0; run < 40; run += 1) {
      const stream = Array.from({ length: 12 }, () => 'ABCDE'[Math.floor(rand() * 5)])
      const opt = lastOf(simulate('opt', stream)).misses
      expect(opt).toBe(minMisses(stream, CAPACITY))
      for (const p of ['lru', 'lfu']) expect(lastOf(simulate(p, stream)).misses).toBeGreaterThanOrEqual(opt)
    }
  })

  test('on the shifting stream LFU keeps A to the end and every B, C, D request misses', () => {
    const states = simulate('lfu', STREAMS.shift.keys)
    for (const st of states.slice(1)) expect(st.slots.map((s) => s.key)).toContain('A')
    for (const st of states.slice(5)) expect(st.event).not.toBe('hit')
  })

  test('writes: what each strategy serves, tick by tick', () => {
    const served = (mode: string, crash = false) => writeTimeline(mode, crash).map((f) => f.served ?? 'W').join('')
    expect(served('ttl')).toBe('11W111222')
    expect(served('invalidate')).toBe('11W222222')
    expect(served('through')).toBe('11W222222')
    expect(served('back')).toBe('11W222222')
    expect(served('back', true)).toBe('11W211111')
    expect(writeTimeline('ttl').filter((f) => f.stale).map((f) => f.t)).toEqual([3, 4, 5])
    expect(lastOf(writeTimeline('ttl'))).toMatchObject({ staleReads: 3, originReads: 2, originWrites: 1, lostWrites: 0 })
    for (const mode of ['invalidate', 'through', 'back']) expect(lastOf(writeTimeline(mode)).staleReads).toBe(0)
    expect(lastOf(writeTimeline('back', true))).toMatchObject({ lostWrites: 1, originWrites: 0, origin: 1 })
    for (const mode of ['ttl', 'invalidate', 'through']) expect(lastOf(writeTimeline(mode, true))).toMatchObject({ lostWrites: 0, origin: 2 })
    // write-back: the origin gets version 2 exactly at tick 5
    expect(writeTimeline('back').map((f) => f.origin)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2])
    expect(writeTimeline('back')).toHaveLength(WRITE_TICKS)
  })

  test('herd: 8 origin fetches without protection, 1 with coalescing and 7 waiting', () => {
    const none = herdTimeline(false)
    const co = herdTimeline(true)
    expect(lastOf(none).originFetches).toBe(8)
    expect(lastOf(co).originFetches).toBe(1)
    expect(co.flatMap((f) => f.readers).filter((r) => r === 'wait')).toHaveLength(7)
    // both serve every reader, and both are fresh again by tick 4
    for (const frames of [none, co]) {
      expect(frames.flatMap((f) => f.readers)).toHaveLength(HERD.readers * HERD.ticks)
      expect(frames[4].readers.every((r) => r === 'hit')).toBe(true)
    }
  })
})

test.describe('caching figures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/caching/')
  })

  test('scoreboard: both streams end at the quoted hit rates', async ({ page }) => {
    const fig = page.locator('figure').first()
    for (let i = 0; i < 12; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig.locator('[data-policy="lru"]')).toContainText('50%')
    await expect(fig.locator('[data-policy="lfu"]')).toContainText('58%')
    await expect(fig.locator('[data-policy="opt"]')).toContainText('58%')
    await fig.getByRole('button', { name: 'Popularity shifts' }).click()
    for (let i = 0; i < 12; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig.locator('[data-policy="lru"]')).toContainText('67%')
    await expect(fig.locator('[data-policy="lfu"]')).toContainText('25%')
    await fig.getByRole('button', { name: 'LFU', exact: true }).click()
    await expect(fig.locator('[data-policy="lfu"]')).toHaveAttribute('data-current', 'yes')
  })

  test('writes: TTL only shows 3 stale reads; write-back with a crash loses the write', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    for (let i = 0; i < 9; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig.locator('g[data-stale="yes"]')).toHaveCount(3)
    await fig.getByRole('button', { name: 'Write-back' }).click()
    await fig.getByRole('button', { name: 'Crash the cache at tick 4' }).click()
    for (let i = 0; i < 5; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig).toContainText('version 2 is lost')
  })

  test('herd: 8 fetches, then 1 with coalescing', async ({ page }) => {
    const fig = page.locator('figure').nth(2)
    for (let i = 0; i < 6; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig).toContainText('Total: 8 origin fetches.')
    await fig.getByRole('button', { name: 'Coalesce misses' }).click()
    for (let i = 0; i < 6; i += 1) await fig.getByRole('button', { name: 'Step', exact: true }).click()
    await expect(fig).toContainText('Total: 1 origin fetch.')
    await expect(fig.locator('g[data-reader="wait"]')).toHaveCount(7)
  })
})
