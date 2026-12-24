import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import {
  CHECKS, G, KEYS, P, RUNS, SECRETS, SITE, framesOf, issue, noteFor, powMod, seal, shareOf, sharedNumber, sign, unseal, verify,
} from '../app/components/tlsData'
import { clickTimes, expectTopicLinks, openFigure, readoutValue } from './util'

type Message = { id: string; text: string; sealed: { body: string } | null }
type Frame = ReturnType<typeof framesOf>[number] & { failed?: string | null; messages: Message[] }

const runOf = (id: string) => RUNS.find((r) => r.id === id)!
const framesFor = (id: string) => framesOf(runOf(id)) as Frame[]
const lastOf = (id: string) => framesFor(id).at(-1)!
const isPrime = (n: number) => {
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return false
  return n > 1
}

test.describe('the arithmetic', () => {
  test('powMod agrees with exact big-integer arithmetic at the largest sizes used', () => {
    const big = (b: number, e: number, m: number) => {
      let r = BigInt(1)
      for (const bit of e.toString(2)) r = (r * r * (bit === '1' ? BigInt(b) : BigInt(1))) % BigInt(m)
      return Number(r)
    }
    for (const k of Object.values(KEYS)) {
      for (const b of [2, 12345, k.publicKey - 1, k.publicKey - 2]) expect(powMod(b, k.privateKey, k.publicKey)).toBe(big(b, k.privateKey, k.publicKey))
    }
  })

  test('467 is prime, and the 466 secrets give 466 different numbers', () => {
    expect(isPrime(P)).toBe(true)
    const shares = new Set(Array.from({ length: P - 1 }, (_, i) => shareOf(i + 1)))
    expect([G, P, shares.size]).toEqual([2, 467, 466])
  })

  test('any two secrets reach the same shared number', () => {
    let different = 0
    for (let a = 1; a < P; a += 1) {
      for (let b = 1; b < P; b += 7) if (sharedNumber(shareOf(b), a) !== sharedNumber(shareOf(a), b)) different += 1
    }
    expect(different).toBe(0)
  })

  test('a signature checks out only for its own text and its own key', () => {
    const s = sign('hello', KEYS.shop)
    expect(verify('hello', s, KEYS.shop.publicKey)).toBe(true)
    expect(verify('hellp', s, KEYS.shop.publicKey)).toBe(false)
    expect(verify('hello', s, KEYS.mallory.publicKey)).toBe(false)
    expect(issue(SITE, 1, KEYS.ca).signature).not.toBe(issue(SITE, 1, KEYS.mallory).signature)
  })

  test('an encrypted message opens with its key, and not after a change to any character', () => {
    const sealed = seal('key', 3, 'GET /cart')
    expect(unseal('key', 3, sealed)).toBe('GET /cart')
    expect(unseal('kez', 3, sealed)).toBeNull()
    for (let i = 0; i < sealed.body.length; i += 1) {
      const swapped = sealed.body[i] === '0' ? '1' : '0'
      expect(unseal('key', 3, { ...sealed, body: sealed.body.slice(0, i) + swapped + sealed.body.slice(i + 1) })).toBeNull()
    }
  })
})

test.describe('the runs', () => {
  test('no attack: every check passes, and only then is a request sent', () => {
    const frames = framesFor('clean')
    expect(frames.map((f) => f.id)).toEqual(['start', 'hello', 'reply', 'certificate', 'verify', 'finished', 'browser-finished', 'request', 'response'])
    expect(frames.at(-1)!.checks).toEqual(Object.fromEntries(CHECKS.map((c) => [c.id, true])))
    for (const f of frames.slice(0, 7)) expect(f.requests).toBe(0)
    expect(frames.at(-1)!.requests).toBe(1)
  })

  test('each attack fails its own check, and no request is ever sent', () => {
    const attacks = ['changed', 'forged', 'other', 'copied']
    expect(attacks.map((id) => lastOf(id).failed)).toEqual(['tag', 'ca', 'name', 'key'])
    for (const id of attacks) {
      expect(lastOf(id).outcome).toBe('stopped')
      for (const f of framesFor(id)) expect(f.requests).toBe(0)
    }
  })

  test('the numbers in the article come from the runs', () => {
    const clean = lastOf('clean')
    expect([clean.browser.share, clean.peer.share, clean.browser.shared, clean.peer.shared]).toEqual([224, 87, 367, 367])
    const changed = lastOf('changed')
    expect([changed.messages[1].text, changed.browser.shared, changed.peer.shared]).toEqual(['number 88', 122, 367])
    for (const id of ['forged', 'other', 'copied']) expect([lastOf(id).browser.shared, lastOf(id).peer.shared]).toEqual([355, 355])
    const page = readFileSync('app/topics/tls-in-action/page.mdx', 'utf8')
    for (const n of ['224', '87', '88', '367', '122', '355', '466']) expect(page).toContain(n)
  })

  test('only the first two messages are readable, and no secret or shared number is ever sent', () => {
    for (const run of RUNS) {
      const { messages, browser } = lastOf(run.id)
      expect(messages.map((m) => m.sealed === null)).toEqual(messages.map((_, i) => i < 2))
      const readable = messages.slice(0, 2).flatMap((m) => m.text.match(/\d+/g) ?? []).map(Number)
      for (const secret of [...Object.values(SECRETS), browser.shared]) expect(readable).not.toContain(secret)
    }
  })

  test('every frame has a note', () => {
    for (const run of RUNS) for (const f of framesFor(run.id)) expect(noteFor(run, f)).toBeTruthy()
  })
})

const open = (page: Page) => openFigure(page, '/topics/tls-in-action/')

test.describe('TLS figure', () => {
  test('no attack ends secure, with one request sent', async ({ page }) => {
    const { fig, step } = await open(page)
    await clickTimes(step, 2)
    await expect(fig.getByTestId('shared-browser')).toHaveText('shared number: 367')
    await expect(readoutValue(page, 'requests sent')).toHaveText('0')
    await clickTimes(step, 6)
    await expect(step).toBeDisabled()
    await expect(fig.locator('[data-verdict="pass"]')).toHaveCount(5)
    await expect(readoutValue(page, 'connection')).toHaveText('secure')
    await expect(readoutValue(page, 'readable messages')).toHaveText('2')
    await expect(readoutValue(page, 'requests sent')).toHaveText('1')
    await fig.getByRole('button', { name: 'Back' }).click()
    await expect(fig.locator('[data-message]')).toHaveCount(7)
  })

  for (const [label, steps, check] of [['Message changed', 3, 'tag'], ['Fake certificate', 3, 'ca'], ['Wrong name', 3, 'name'], ['Copied certificate', 4, 'key']] as const) {
    test(`${label}: the browser closes the connection at one check`, async ({ page }) => {
      const { fig, step } = await open(page)
      await step.click()
      await fig.getByRole('button', { name: label }).click()
      await expect(fig.locator('[data-message]')).toHaveCount(0)
      await clickTimes(step, steps)
      await expect(step).toBeDisabled()
      await expect(fig.locator('[data-verdict="fail"]')).toHaveCount(1)
      await expect(fig.locator(`[data-check="${check}"]`)).toHaveAttribute('data-verdict', 'fail')
      await expect(readoutValue(page, 'connection')).toHaveText('closed by the browser')
      await expect(readoutValue(page, 'requests sent')).toHaveText('0')
    })
  }

  test('on a 375 px phone nothing runs off the page at the end of the longest run', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const { step } = await open(page)
    await clickTimes(step, 8)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  })

  test('links both ways with Encryption and Public Keys and HTTP and APIs', async ({ page }) => {
    await expectTopicLinks(page, 'tls-in-action', ['encryption-and-public-keys', 'http-and-apis'], ['encryption-and-public-keys', 'http-and-apis'])
  })
})
