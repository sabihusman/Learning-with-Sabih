import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import {
  RETRY_S,
  AMOUNT,
  MAX_ATTEMPTS,
  DEFAULTS,
  SEND,
  HANDLE,
  REPLY,
  initialState,
  step,
  run,
  charged,
  responseText,
} from '../app/components/idempotencyData'

// Logic checks for every worked number on the Idempotency page, then the
// figure's controls and readouts, then the links in all three directions.

type Sim = ReturnType<typeof initialState>
const play = (over: Partial<typeof DEFAULTS> = {}) => run(initialState(), { ...DEFAULTS, ...over })
const heard = (s: Sim) => s.responses.map((r) => (r.lost ? 'lost' : responseText(r.response)))

test.describe('idempotency simulation', () => {
  test('no reply lost: one attempt, one charge, whatever the switches', () => {
    for (const useKey of [false, true]) {
      for (const useStore of [false, true]) {
        const s = play({ lost: 0, useKey, useStore })
        expect(s.attempt).toBe(1)
        expect(s.charges).toHaveLength(1)
        expect(heard(s)).toEqual(['201 Created, ch_1'])
      }
    }
  })

  test('the worked run, both switches off: two lost replies give three charges, $60', () => {
    const s = play()
    expect(s.attempt).toBe(3)
    expect(s.charges.map((c) => c.t)).toEqual([0, RETRY_S, 2 * RETRY_S])
    expect(charged(s)).toBe(3 * AMOUNT)
    expect(charged(s)).toBe(60)
    expect(heard(s)).toEqual(['lost', 'lost', '201 Created, ch_3'])
  })

  test('a key without a store, or a store without a key, changes nothing', () => {
    for (const over of [{ useKey: true }, { useStore: true }]) {
      const s = play(over)
      expect(s.charges).toEqual(play().charges)
      expect(heard(s)).toEqual(heard(play()))
      expect(s.stored).toBeNull()
    }
  })

  test('key and store: one charge, and the retries get the stored result', () => {
    const s = play({ useKey: true, useStore: true })
    expect(s.charges).toHaveLength(1)
    expect(charged(s)).toBe(AMOUNT)
    expect(heard(s)).toEqual(['lost', 'lost', '201 Created, ch_1 (stored copy)'])
    expect(s.stored).toEqual({ response: { status: 201, chargeId: 'ch_1', replayed: false }, savedAt: 0 })
  })

  test('expiry on the page: kept 15 s, the attempt at 20 s charges again', () => {
    const s = play({ useKey: true, useStore: true, ttl: 15 })
    expect(s.charges.map((c) => c.id)).toEqual(['ch_1', 'ch_2'])
    expect(s.charges[1].t).toBe(20)
    expect(heard(s)).toEqual(['lost', 'lost', '201 Created, ch_2'])
  })

  test('a result exactly as old as the expiry time is gone', () => {
    const s = play({ useKey: true, useStore: true, ttl: RETRY_S })
    expect(s.charges).toHaveLength(3)
  })

  test('assessment: kept 15 s, three lost replies, attempts at 0, 10, 20 and 30 s: two charges', () => {
    const s = play({ useKey: true, useStore: true, ttl: 15, lost: 3 })
    expect(s.attempt).toBe(MAX_ATTEMPTS)
    expect(s.charges.map((c) => c.t)).toEqual([0, 20])
    expect(heard(s)).toEqual(['lost', 'lost', 'lost', '201 Created, ch_2 (stored copy)'])
  })

  test('each attempt is three events in order, and the run ends on a reply that arrives', () => {
    let s = initialState()
    const kinds: string[] = []
    while (!s.finished) {
      s = step(s, DEFAULTS)
      kinds.push(s.last?.kind ?? '')
    }
    expect(kinds).toEqual([SEND, HANDLE, REPLY, SEND, HANDLE, REPLY, SEND, HANDLE, REPLY])
    expect(s.events).toBe(9)
    expect(step(s, DEFAULTS)).toBe(s)
  })

  test('step never changes its input', () => {
    let s = initialState()
    for (let i = 0; i < 9; i++) {
      const before = JSON.stringify(s)
      const next = step(s, { ...DEFAULTS, useKey: true, useStore: true })
      expect(JSON.stringify(s)).toBe(before)
      s = next
    }
  })
})

test.describe('idempotency figure', () => {
  test('the worked run in the figure: three charges, then one with key and store', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/idempotency/')
    // a Step that changes a readout proves React has hydrated; Reset puts it back
    await stepBtn.click()
    await expect(readoutValue(page, 'attempts sent')).toHaveText('1')
    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'attempts sent')).toHaveText('0')

    await clickTimes(stepBtn, 9)
    await expect(readoutValue(page, 'charges')).toHaveText('3')
    await expect(readoutValue(page, 'amount charged')).toHaveText('$60')
    await expect(readoutValue(page, 'responses received')).toHaveText('1')
    await expect(fig.getByTestId('idem-resp-3')).toContainText('201 Created, ch_3')
    await expect(stepBtn).toBeDisabled()

    await fig.getByTestId('idem-key').getByRole('button', { name: 'On' }).click()
    await fig.getByTestId('idem-store').getByRole('button', { name: 'On' }).click()
    await fig.getByRole('button', { name: 'Reset' }).click()
    await clickTimes(stepBtn, 9)
    await expect(readoutValue(page, 'charges')).toHaveText('1')
    await expect(readoutValue(page, 'amount charged')).toHaveText('$20')
    await expect(fig.getByTestId('idem-resp-3')).toContainText('ch_1 (stored copy)')
    await expect(fig.getByTestId('idem-store-text')).toContainText('ch_1')
  })

  test('the key alone still charges again, and the status says why', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/idempotency/')
    await stepBtn.click()
    await expect(readoutValue(page, 'attempts sent')).toHaveText('1')
    await fig.getByRole('button', { name: 'Reset' }).click()
    await fig.getByTestId('idem-key').getByRole('button', { name: 'On' }).click()
    await clickTimes(stepBtn, 5)
    await expect(readoutValue(page, 'charges')).toHaveText('2')
    await expect(fig).toContainText('with no store the server cannot look it up')
  })

  test('the expiry slider: kept 15 s charges twice', async ({ page }) => {
    const { fig, step: stepBtn } = await openFigure(page, '/topics/idempotency/')
    await stepBtn.click()
    await expect(readoutValue(page, 'attempts sent')).toHaveText('1')
    await fig.getByRole('button', { name: 'Reset' }).click()
    await fig.getByTestId('idem-key').getByRole('button', { name: 'On' }).click()
    await fig.getByTestId('idem-store').getByRole('button', { name: 'On' }).click()
    await fig.getByRole('slider', { name: /^Key kept for/ }).fill('15')
    await expect(fig.locator('label[for="idem-ttl"]')).toContainText('15 s')
    await clickTimes(stepBtn, 9)
    await expect(readoutValue(page, 'charges')).toHaveText('2')
    await expect(readoutValue(page, 'time')).toHaveText('20 s')
  })

  test('Run plays to the end and stops', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/idempotency/')
    await fig.getByRole('button', { name: 'Run' }).click()
    await expect(readoutValue(page, 'responses received')).toHaveText('1', { timeout: 15000 })
    await expect(fig.getByRole('button', { name: 'Run' })).toBeDisabled()
  })

  test('links with HTTP and APIs, Message Queues and Circuit Breaker', async ({ page }) => {
    await page.goto('/topics/idempotency/')
    for (const href of ['/topics/http-and-apis/', '/topics/message-queues/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/http-and-apis/', '/topics/message-queues/', '/topics/circuit-breaker/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/idempotency/"]')).toHaveCount(1)
    }
  })
})
