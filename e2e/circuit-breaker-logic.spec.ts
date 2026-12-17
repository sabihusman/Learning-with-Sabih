import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import {
  TIMEOUT_MS,
  DEFAULTS,
  CLOSED,
  OPEN,
  HALF_OPEN,
  OK,
  WAITED,
  FAST,
  initialState,
  toggleDependency,
  step,
  run,
  healthyLatency,
  downTicks,
} from '../app/components/circuitBreakerData'

// Logic checks for every worked number on the Circuit Breaker page, then the
// figure's controls and readouts, then the links in both directions.

const down = () => toggleDependency(initialState())
const outcomes = (s: ReturnType<typeof initialState>) => s.history.map((h) => h.outcome)
const waitedTicks = (s: ReturnType<typeof initialState>) => s.history.filter((h) => h.outcome === WAITED).map((h) => h.tick)

test.describe('circuit breaker simulation', () => {
  test('a healthy dependency: every call succeeds and the breaker stays closed', () => {
    const s = run(initialState(), DEFAULTS, 30)
    expect(s.breaker).toBe(CLOSED)
    expect(s.succeeded).toBe(30)
    expect(s.waited + s.failedFast + s.savedMs).toBe(0)
    expect(outcomes(s).every((o) => o === OK)).toBe(true)
  })

  test('healthy latency is 40 to 120 ms and the same on every run', () => {
    const lat = Array.from({ length: 500 }, (_, i) => healthyLatency(i + 1))
    expect(Math.min(...lat)).toBeGreaterThanOrEqual(40)
    expect(Math.max(...lat)).toBeLessThanOrEqual(120)
    expect(lat.every(Number.isInteger)).toBe(true)
    expect(Array.from({ length: 500 }, (_, i) => healthyLatency(i + 1))).toEqual(lat)
  })

  test('the worked run: threshold 3, cooldown 4, 20 calls to a failed dependency', () => {
    const s = run(down(), DEFAULTS, 20)
    // calls 1 to 3 wait, then one trial every 5 ticks
    expect(waitedTicks(s)).toEqual([1, 2, 3, 8, 13, 18])
    expect(s.waited).toBe(6)
    expect(s.failedFast).toBe(14)
    expect(s.waitedMs).toBe(12000)
    expect(s.savedMs).toBe(28000)
    // with no breaker every call would have waited: 40 s
    expect(downTicks(s) * TIMEOUT_MS).toBe(40000)
    expect(s.history.filter((h) => h.trial).map((h) => h.tick)).toEqual([8, 13, 18])
  })

  test('the states in order: closed, open after the threshold, half-open after the cooldown', () => {
    let s = down()
    s = run(s, DEFAULTS, 2)
    expect(s.breaker).toBe(CLOSED)
    expect(s.failures).toBe(2)
    s = step(s, DEFAULTS)
    expect(s.breaker).toBe(OPEN)
    expect(s.cooldown).toBe(DEFAULTS.cooldown)
    s = run(s, DEFAULTS, 3)
    expect(s.breaker).toBe(OPEN)
    expect(s.cooldown).toBe(1)
    s = step(s, DEFAULTS)
    expect(s.breaker).toBe(HALF_OPEN)
    expect(s.last?.outcome).toBe(FAST)
  })

  test('a failed trial reopens with a fresh cooldown; a good trial closes and resets the count', () => {
    let s = run(down(), DEFAULTS, 7) // half-open after tick 7
    expect(s.breaker).toBe(HALF_OPEN)
    const failedTrial = step(s, DEFAULTS)
    expect(failedTrial.last).toMatchObject({ outcome: WAITED, trial: true })
    expect(failedTrial.breaker).toBe(OPEN)
    expect(failedTrial.cooldown).toBe(DEFAULTS.cooldown)

    s = toggleDependency(s) // the dependency recovers before the trial
    const goodTrial = step(s, DEFAULTS)
    expect(goodTrial.last).toMatchObject({ outcome: OK, trial: true })
    expect(goodTrial.breaker).toBe(CLOSED)
    expect(goodTrial.failures).toBe(0)
  })

  test('recovery while open: calls keep failing fast until the trial', () => {
    let s = run(down(), DEFAULTS, 3) // just opened
    s = toggleDependency(s)
    s = run(s, DEFAULTS, 4)
    expect(outcomes(s).slice(3)).toEqual([FAST, FAST, FAST, FAST])
    // failing fast while the dependency is up saves nothing
    expect(s.savedMs).toBe(0)
    s = step(s, DEFAULTS)
    expect(s.last).toMatchObject({ outcome: OK, trial: true })
    expect(s.breaker).toBe(CLOSED)
  })

  test('a success while closed resets the count of failures in a row', () => {
    let s = run(down(), DEFAULTS, 2)
    s = step(toggleDependency(s), DEFAULTS)
    expect(s.failures).toBe(0)
    s = run(toggleDependency(s), DEFAULTS, 2)
    expect(s.breaker).toBe(CLOSED)
  })

  test('assessment: threshold 2, cooldown 3, the first 10 calls wait on 1, 2, 6 and 10', () => {
    const s = run(down(), { threshold: 2, cooldown: 3 }, 10)
    expect(waitedTicks(s)).toEqual([1, 2, 6, 10])
  })

  test('step never changes its input', () => {
    const s0 = down()
    const copy = JSON.parse(JSON.stringify(s0))
    step(s0, DEFAULTS)
    expect(s0).toEqual(copy)
  })
})

test.describe('circuit breaker figure', () => {
  test('the worked run in the figure: 6 waited, 14 failed fast, 28 s saved', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/circuit-breaker/')
    // a Step that moves the clock proves React has hydrated; Reset puts it back
    await stepBtn.click()
    await expect(readoutValue(page, 'tick')).toHaveText('1')
    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'tick')).toHaveText('0')

    await fig.getByRole('button', { name: 'Fail dependency' }).click()
    await expect(fig.getByTestId('cb-dep')).toHaveText('down')
    await clickTimes(stepBtn, 3)
    await expect(readoutValue(page, 'state')).toHaveText('open')
    await expect(fig).toContainText('3 failures in a row, so the breaker opened')
    await clickTimes(stepBtn, 4)
    await expect(readoutValue(page, 'state')).toHaveText('half-open')
    await clickTimes(stepBtn, 13)
    await expect(readoutValue(page, 'tick')).toHaveText('20')
    await expect(readoutValue(page, 'calls that waited')).toHaveText('6')
    await expect(readoutValue(page, 'calls failed fast')).toHaveText('14')
    await expect(readoutValue(page, 'time saved')).toHaveText('28 s')
  })

  test('restoring the dependency closes the breaker only at the trial', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/circuit-breaker/')
    await stepBtn.click()
    await expect(readoutValue(page, 'tick')).toHaveText('1')
    await fig.getByRole('button', { name: 'Fail dependency' }).click()
    await clickTimes(stepBtn, 3)
    await expect(readoutValue(page, 'state')).toHaveText('open')
    await fig.getByRole('button', { name: 'Restore dependency' }).click()
    await clickTimes(stepBtn, 4)
    await expect(readoutValue(page, 'state')).toHaveText('half-open')
    await stepBtn.click()
    await expect(readoutValue(page, 'state')).toHaveText('closed')
    await expect(fig).toContainText('The trial call succeeded, so the breaker closed.')
  })

  test('the threshold slider changes when the breaker opens', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/circuit-breaker/')
    await stepBtn.click()
    await expect(readoutValue(page, 'tick')).toHaveText('1')
    await fig.getByRole('slider', { name: /^Threshold/ }).fill('5')
    await expect(fig.locator('label[for="cb-threshold"]')).toContainText('5 failures')
    await fig.getByRole('button', { name: 'Fail dependency' }).click()
    await clickTimes(stepBtn, 4)
    await expect(readoutValue(page, 'state')).toHaveText('closed')
    await stepBtn.click()
    await expect(readoutValue(page, 'state')).toHaveText('open')
    await expect(readoutValue(page, 'calls that waited')).toHaveText('5')
  })

  test('Run advances the clock and Pause stops it', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/circuit-breaker/')
    await fig.getByRole('button', { name: 'Run' }).click()
    await expect(readoutValue(page, 'tick')).not.toHaveText('0')
    await fig.getByRole('button', { name: 'Pause' }).click()
    const t = await readoutValue(page, 'tick').textContent()
    await page.waitForTimeout(1000)
    await expect(readoutValue(page, 'tick')).toHaveText(t ?? '')
  })

  test('links both ways with Percentiles and Tail Latency and Load Balancing', async ({ page }) => {
    await page.goto('/topics/circuit-breaker/')
    for (const href of ['/topics/percentiles-and-tail-latency/', '/topics/http-and-apis/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/percentiles-and-tail-latency/', '/topics/load-balancing/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/circuit-breaker/"]')).toHaveCount(1)
    }
  })
})
