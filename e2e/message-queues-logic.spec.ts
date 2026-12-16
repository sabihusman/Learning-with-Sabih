import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import {
  BURST,
  DEFAULTS,
  initialState,
  requestBurst,
  step,
  run,
  depth,
  oldestWait,
  averageWait,
  averageDepth,
} from '../app/components/messageQueueData'

// Logic checks for every worked number on the Message Queues page, then the
// figure's controls and readouts, then the links in both directions.

const OVER = { ...DEFAULTS, producer: 5 }

test.describe('message queue simulation', () => {
  test('starting settings: the queue settles at 3 and every message waits 1 tick', () => {
    const s = run(initialState(), DEFAULTS, 10)
    expect(depth(s)).toBe(3)
    expect(oldestWait(s)).toBe(1)
    expect(averageWait(s)).toBe(1)
    expect(s.history.slice(1)).toEqual(Array(10).fill(3))
    // Little's law in the steady state: 3 = 3 x 1
    expect(averageDepth(s)).toBe(DEFAULTS.producer * averageWait(s))
  })

  test('producer 5 against consumer 4: +1 a tick, full on tick 16', () => {
    const s = run(initialState(), { ...OVER, mode: 'drop' }, 16)
    expect(s.history.slice(1, 4)).toEqual([5, 6, 7])
    expect(s.history.indexOf(20)).toBe(16)
    expect(s.history.slice(1, 16).every((d) => d < 20)).toBe(true)
    expect(s.dropped).toBe(0)
  })

  test('a burst of 12 lifts 3 to 15 and drains by 1 a tick over 12 ticks', () => {
    expect(BURST).toBe(12)
    let s = run(initialState(), DEFAULTS, 5)
    s = step(requestBurst(s), DEFAULTS)
    expect(depth(s)).toBe(15)
    const burstTick = s.tick
    while (depth(s) > 3) s = step(s, DEFAULTS)
    expect(s.tick - burstTick).toBe(12)
    expect(s.history.slice(burstTick)).toEqual([15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3])
    expect(s.dropped).toBe(0)
    expect(s.blockedTicks).toBe(0)
  })

  test('full queue in both modes by tick 30', () => {
    const drop = run(initialState(), { ...OVER, mode: 'drop' }, 30)
    const block = run(initialState(), { ...OVER, mode: 'block' }, 30)
    expect(drop.delivered).toBe(116)
    expect(block.delivered).toBe(116)
    expect(drop.dropped).toBe(14)
    expect(drop.produced).toBe(150)
    expect(block.dropped).toBe(0)
    expect(block.produced).toBe(135)
    expect(block.blockedTicks).toBeGreaterThan(0)
    // the blocked producer is held to the consumer's pace over its 5-tick cycle
    const b16 = run(initialState(), { ...OVER, mode: 'block' }, 16)
    const b21 = run(b16, { ...OVER, mode: 'block' }, 5)
    expect((b21.produced - b16.produced) / 5).toBe(4)
    // drops start on tick 17, one a tick: 4 by tick 20 (assessment mq-3)
    expect(run(initialState(), { ...OVER, mode: 'drop' }, 17).dropped).toBe(1)
    expect(run(initialState(), { ...OVER, mode: 'drop' }, 20).dropped).toBe(4)
  })

  test("Little's law on the full queue: 20 = 4 x 5", () => {
    const full = run(initialState(), { ...OVER, mode: 'drop' }, 30)
    expect(depth(full)).toBe(20)
    expect(oldestWait(full)).toBe(5)
    // over the next 10 ticks: 4 accepted a tick, every delivered message waited 5
    const later = run(full, { ...OVER, mode: 'drop' }, 10)
    expect((later.delivered - full.delivered) / 10).toBe(4)
    expect((later.waitSum - full.waitSum) / (later.delivered - full.delivered)).toBe(5)
    expect(later.lastWait).toBe(5)
    expect(4 * 5).toBe(20)
    // the page's arithmetic example, and the assessment's
    expect(200 * 0.5).toBe(100)
    expect(400 / 50).toBe(8)
  })

  test("Little's law holds exactly over a run that starts and ends empty", () => {
    let s = requestBurst(initialState())
    s = run(s, { ...DEFAULTS, producer: 0 }, 6)
    expect(depth(s)).toBe(0)
    const arrivalRate = s.delivered / s.tick
    expect(averageDepth(s)).toBeCloseTo(arrivalRate * averageWait(s), 12)
  })

  test('step never mutates its input', () => {
    const s = run(initialState(), OVER, 3)
    const copy = JSON.parse(JSON.stringify(s))
    step(s, OVER)
    expect(s).toEqual(copy)
  })
})

test.describe('the figure', () => {
  test('steps, bursts, switches mode and resets', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/message-queues/')
    await expect(readoutValue(page, 'tick')).toHaveText('0')
    await clickTimes(stepBtn, 5)
    await expect(readoutValue(page, 'depth')).toHaveText('3 of 20')
    await expect(readoutValue(page, 'oldest wait')).toHaveText('1 tick')
    await expect(readoutValue(page, 'delivered')).toHaveText('12')

    await fig.getByRole('button', { name: 'Burst +12' }).click()
    await stepBtn.click()
    await expect(readoutValue(page, 'depth')).toHaveText('15 of 20')
    await clickTimes(stepBtn, 12)
    await expect(readoutValue(page, 'tick')).toHaveText('18')
    await expect(readoutValue(page, 'depth')).toHaveText('3 of 20')

    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'tick')).toHaveText('0')

    // producer to 5, drop when full: full on tick 16, 1 dropped on tick 17
    await fig.getByRole('slider', { name: /^Producer/ }).fill('5')
    await fig.getByRole('button', { name: 'Drop when full' }).click()
    await clickTimes(stepBtn, 16)
    await expect(readoutValue(page, 'depth')).toHaveText('20 of 20')
    await expect(readoutValue(page, 'dropped')).toHaveText('0')
    await stepBtn.click()
    await expect(readoutValue(page, 'dropped')).toHaveText('1')
    await expect(readoutValue(page, 'oldest wait')).toHaveText('5 ticks')

    // same settings, block the producer: nothing dropped, the producer holds 1
    await fig.getByRole('button', { name: 'Reset' }).click()
    await fig.getByRole('button', { name: 'Block the producer' }).click()
    await clickTimes(stepBtn, 17)
    await expect(readoutValue(page, 'dropped')).toHaveText('0')
    await expect(readoutValue(page, 'producer blocked')).toHaveText('1 tick')
    await expect(fig.getByTestId('mq-held')).toHaveText('holds 1')
  })

  test('the status line: equal rates hold a backlog, a blocked burst waits, capacity stays above depth', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/message-queues/')
    // Wait until the page is interactive before touching a slider: a Step that
    // moves the clock proves React has hydrated, and Reset puts it back.
    await stepBtn.click()
    await expect(readoutValue(page, 'tick')).toHaveText('1')
    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'tick')).toHaveText('0')
    // equal rates after a burst: the backlog neither grows nor drains
    await fig.getByRole('slider', { name: /^Producer/ }).fill('4')
    await expect(fig.locator('label[for="mq-producer"]')).toContainText('4 per tick')
    await clickTimes(stepBtn, 3)
    await fig.getByRole('button', { name: 'Burst +12' }).click()
    await clickTimes(stepBtn, 6)
    await expect(readoutValue(page, 'depth')).toHaveText('16 of 20')
    await expect(fig).toContainText('The rates are equal, so the backlog of 12 stays where it is.')
    await expect(fig).not.toContainText('draining')

    // a burst pressed while the producer is blocked waits for the hand-over
    await fig.getByRole('button', { name: 'Reset' }).click()
    await fig.getByRole('slider', { name: /^Producer/ }).fill('8')
    await fig.getByRole('slider', { name: /^Capacity/ }).fill('10')
    await clickTimes(stepBtn, 2)
    await expect(fig.getByTestId('mq-held')).toHaveText('holds 2')
    await fig.getByRole('button', { name: 'Burst +12' }).click()
    await expect(fig).toContainText('arrives once the producer has handed over what it holds')

    // capacity cannot go below the messages already waiting
    await expect(fig.getByRole('slider', { name: /^Capacity/ })).toHaveAttribute('min', '10')
  })

  test('Run advances the clock and Pause stops it', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/message-queues/')
    await fig.getByRole('button', { name: 'Run' }).click()
    await expect(readoutValue(page, 'tick')).not.toHaveText('0')
    await fig.getByRole('button', { name: 'Pause' }).click()
    const t = await readoutValue(page, 'tick').textContent()
    await page.waitForTimeout(1000)
    await expect(readoutValue(page, 'tick')).toHaveText(t ?? '')
  })

  test('links both ways with Load Balancing and Streaming and Buffering', async ({ page }) => {
    await page.goto('/topics/message-queues/')
    for (const href of ['/topics/load-balancing/', '/topics/streaming-and-buffering/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/load-balancing/', '/topics/streaming-and-buffering/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/message-queues/"]')).toHaveCount(1)
    }
  })
})
