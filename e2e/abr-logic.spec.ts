import { test, expect } from '@playwright/test'
import {
  ABR_HIGH_AT,
  ABR_MEDIUM_AT,
  BUFFER_CAP,
  BUFFER_START,
  LADDER,
  RESUME_SEC,
  TRACE_SECONDS,
  abrQuality,
  bandwidthAt,
  simulateTrace,
} from '../app/components/streamingData'

// Pure-logic checks for the buffer-over-time figure (item 41), then figure checks.
// The simulator is compared with an independent re-implementation written here.

function independent(mode: 'fixed' | 'abr') {
  let buffer = BUFFER_START
  let stalled = false
  let stalls = 0
  let frozen = 0
  const levels: number[] = [buffer]
  const qualities: number[] = []
  for (let t = 0; t < TRACE_SECONDS; t += 1) {
    const q = mode === 'fixed' ? 2 : buffer >= ABR_HIGH_AT ? 2 : buffer >= ABR_MEDIUM_AT ? 1 : 0
    qualities.push(q)
    const gained = bandwidthAt(t) / LADDER[q].mbps
    if (stalled) frozen += 1
    let next = buffer + gained - (stalled ? 0 : 1)
    next = Math.max(0, Math.min(BUFFER_CAP, next))
    if (!stalled && next <= 0) {
      stalled = true
      stalls += 1
    } else if (stalled && next >= RESUME_SEC) stalled = false
    buffer = next
    levels.push(buffer)
  }
  return { levels, qualities, stalls, frozen }
}

test.describe('abr trace logic', () => {
  test('the simulator matches an independent implementation, second by second', () => {
    for (const mode of ['fixed', 'abr'] as const) {
      const run = simulateTrace(mode)
      const ref = independent(mode)
      expect(run.frames).toHaveLength(TRACE_SECONDS + 1)
      run.frames.forEach((f, i) => expect(f.buffer).toBeCloseTo(ref.levels[i], 9))
      expect(run.frames.slice(0, TRACE_SECONDS).map((f) => f.quality)).toEqual(ref.qualities)
      expect(run.stalls).toBe(ref.stalls)
      expect(run.stalledSeconds).toBe(ref.frozen)
    }
  })

  test('fixed quality: stalls at 29 s and 52 s, 8 seconds frozen', () => {
    const run = simulateTrace('fixed')
    expect(run.stalls).toBe(2)
    expect(run.stalledSeconds).toBe(8)
    expect(run.meanMbps).toBe(5)
    const stalledAt = run.frames.filter((f) => f.stalled).map((f) => f.t)
    expect(stalledAt).toEqual([29, 30, 31, 32, 52, 53, 54, 55])
    expect(run.frames[12].buffer).toBe(BUFFER_CAP) // full when the first dip begins
    expect(run.frames[13].buffer).toBeCloseTo(9.4, 9) // loses 0.6 s per second
  })

  test('adaptive bitrate: no stalls, 6 switches, 3.9 Mbps average, never below 2.0 s', () => {
    const run = simulateTrace('abr')
    expect(run.stalls).toBe(0)
    expect(run.stalledSeconds).toBe(0)
    expect(run.switches).toBe(6)
    expect(run.meanMbps.toFixed(1)).toBe('3.9')
    expect(Math.min(...run.frames.map((f) => f.buffer))).toBeCloseTo(2.0, 9)
    // steps down to medium at 19 s, and the first dip never takes it below 3.2 s
    expect(run.frames[18].quality).toBe(2)
    expect(run.frames[19].quality).toBe(1)
    expect(Math.min(...run.frames.slice(12, 33).map((f) => f.buffer))).toBeCloseTo(3.2, 9)
    // the second dip reaches the lowest rung, and the buffer still drains by 0.2 s
    expect(run.frames[52].quality).toBe(0)
    expect(run.frames[53].buffer - run.frames[52].buffer).toBeCloseTo(-0.2, 9)
    const perQuality = [0, 1, 2].map((q) => run.frames.slice(0, TRACE_SECONDS).filter((f) => f.quality === q).length)
    expect(perQuality).toEqual([3, 22, 35])
  })

  test('the rule and the trace', () => {
    expect([0, 2.9, 3, 5.9, 6, 10].map(abrQuality)).toEqual([0, 0, 1, 1, 2, 2])
    expect([0, 11, 12, 31, 32, 41, 42, 53, 54, 59].map(bandwidthAt)).toEqual([8, 8, 2, 2, 8, 8, 0.8, 0.8, 8, 8])
    expect(LADDER.map((l) => l.mbps)).toEqual([1, 2.5, 5])
  })
})

test.describe('abr trace figure', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/streaming-and-buffering/')
  })

  test('run to end in both modes shows the quoted totals', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    await fig.getByRole('button', { name: 'Run to end' }).click()
    await expect(fig).toContainText('End of the trace: 2 stalls, 8 seconds frozen, average quality 5.0 Mbps.')
    await expect(fig.locator('rect[data-stalled]')).toHaveCount(8)
    await fig.getByRole('button', { name: 'Adaptive bitrate' }).click()
    await fig.getByRole('button', { name: 'Run to end' }).click()
    await expect(fig).toContainText('End of the trace: 0 stalls, 0 seconds frozen, average quality 3.9 Mbps.')
    await expect(fig.locator('rect[data-stalled]')).toHaveCount(0)
    await expect(fig.locator('rect[data-quality="0"]')).toHaveCount(3)
    await expect(fig.locator('rect[data-quality="1"]')).toHaveCount(22)
  })

  test('stepping reveals one second at a time', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    for (let i = 0; i < 3; i += 1) await fig.getByRole('button', { name: 'Step 1 s' }).click()
    await expect(fig.locator('rect[data-quality]')).toHaveCount(3)
    await expect(fig).toContainText('3 s: network 8 Mbps')
  })
})
