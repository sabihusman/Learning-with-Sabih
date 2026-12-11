import { test, expect } from '@playwright/test'
import {
  MESSAGES,
  PACKET_COUNT,
  PROTOCOLS,
  READ_SIZES,
  byteOwners,
  deliveredAfter,
  deliveredCount,
  heldSeqs,
  initialState,
  isDone,
  step,
  streamOf,
  tcpReads,
  udpReads,
} from '../app/components/tcpUdpData'

// Pure-logic checks for the TCP, UDP and QUIC figures (item 40), then figure checks.

function run(protocol: string, loss: number) {
  let s = initialState(protocol, loss)
  const trace = [s]
  while (!isDone(s)) {
    s = step(s)
    trace.push(s)
  }
  return trace
}
const lostSeqs = (loss: number) => initialState('TCP', loss).queue.filter((e) => e.lost).map((e) => e.seq)

test.describe('tcp/udp/quic logic', () => {
  test('all three protocols face the same drops at every loss setting', () => {
    for (let loss = 0; loss <= 50; loss += 5) {
      const base = initialState('TCP', loss).queue.slice(0, PACKET_COUNT).map((e) => e.lost)
      for (const p of PROTOCOLS) expect(initialState(p, loss).queue.slice(0, PACKET_COUNT).map((e) => e.lost)).toEqual(base)
    }
    expect(lostSeqs(25)).toEqual([2, 4, 7])
    expect(lostSeqs(10)).toEqual([4])
  })

  test('the numbers the page quotes at 25 and 10 percent loss', () => {
    expect(PROTOCOLS.map((p) => deliveredAfter(p, 25, 8))).toEqual([1, 5, 3]) // TCP, UDP, QUIC
    expect(PROTOCOLS.map((p) => deliveredAfter(p, 10, 8))).toEqual([3, 7, 5])
    const tcp = run('TCP', 25)
    const quic = run('QUIC', 25)
    expect(tcp).toHaveLength(12) // start + 11 sends
    expect(quic).toHaveLength(12)
    expect(heldSeqs(tcp[8])).toEqual([3, 5, 6, 8])
    expect(tcp[8].released).toEqual([1])
    expect(quic[8].released).toEqual([1, 3, 5])
    expect(heldSeqs(quic[8])).toEqual([6, 8])
    expect(run('UDP', 25)).toHaveLength(9)
    expect(deliveredCount(run('UDP', 25)[8])).toBe(5)
  })

  test('TCP and QUIC always deliver all 8; QUIC never trails TCP; each QUIC stream stays in order', () => {
    for (let loss = 0; loss <= 50; loss += 1) {
      const tcp = run('TCP', loss)
      const quic = run('QUIC', loss)
      expect(deliveredCount(tcp[tcp.length - 1])).toBe(8)
      expect(deliveredCount(quic[quic.length - 1])).toBe(8)
      expect(tcp[tcp.length - 1].released).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
      for (let t = 0; t < quic.length; t += 1) expect(deliveredCount(quic[t])).toBeGreaterThanOrEqual(deliveredCount(tcp[t]))
      const released = quic[quic.length - 1].released
      for (const st of ['A', 'B']) {
        const mine = released.filter((seq) => streamOf(seq) === st)
        expect(mine).toEqual([...mine].sort((a, b) => a - b))
        expect(mine).toHaveLength(4)
      }
    }
  })

  test('a QUIC packet waits only for its own stream', () => {
    // 10 percent loss drops packet 4 (stream B): stream A is never held
    for (const s of run('QUIC', 10)) expect(heldSeqs(s).filter((seq) => streamOf(seq) === 'A')).toEqual([])
    // under TCP the same loss holds stream A packets 5 and 7 as well
    expect(heldSeqs(run('TCP', 10)[8])).toEqual([5, 6, 7, 8])
  })

  test('byte stream versus datagrams: the reads the page quotes', () => {
    expect(MESSAGES).toEqual(['HELLO', 'HI', 'BYE'])
    expect(tcpReads(MESSAGES, 4).map((r) => r.data)).toEqual(['HELL', 'OHIB', 'YE'])
    expect(tcpReads(MESSAGES, 6).map((r) => r.data)).toEqual(['HELLOH', 'IBYE'])
    expect(tcpReads(MESSAGES, 16).map((r) => r.data)).toEqual(['HELLOHIBYE'])
    expect(udpReads(MESSAGES, 4)).toEqual([
      { data: 'HELL', dropped: 1 },
      { data: 'HI', dropped: 0 },
      { data: 'BYE', dropped: 0 },
    ])
    for (const z of READ_SIZES) {
      expect(udpReads(MESSAGES, z)).toHaveLength(3) // one read per datagram, always
      expect(tcpReads(MESSAGES, z).map((r) => r.data).join('')).toBe('HELLOHIBYE') // no byte lost or reordered
    }
    // the middle 4-byte read holds bytes of all three messages
    expect([...new Set(byteOwners(MESSAGES).slice(4, 8))]).toEqual([0, 1, 2])
  })
})

test.describe('tcp/udp/quic figures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/tcp-and-udp/')
  })

  test('QUIC after eight sends: 1, 3 and 5 released, 6 and 8 held', async ({ page }) => {
    const fig = page.locator('figure').first()
    await fig.getByRole('button', { name: 'QUIC' }).click()
    for (let i = 0; i < 8; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig.locator('g[data-slot="released"]')).toHaveCount(3)
    await expect(fig.locator('g[data-slot="held"]')).toHaveCount(2)
    await expect(fig.locator('g[data-seq="5"]')).toHaveAttribute('data-slot', 'released')
    await expect(fig.locator('g[data-seq="6"]')).toHaveAttribute('data-slot', 'held')
    for (let i = 0; i < 3; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig.locator('g[data-slot="released"]')).toHaveCount(8)
  })

  test('TCP after eight sends: only packet 1 released, four held', async ({ page }) => {
    const fig = page.locator('figure').first()
    for (let i = 0; i < 8; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig.locator('g[data-slot="released"]')).toHaveCount(1)
    await expect(fig.locator('g[data-slot="held"]')).toHaveCount(4)
  })

  test('byte-stream figure: 4-byte reads, then 16', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    await expect(fig.locator('[data-row="stream"]')).toContainText('HELLOHIBYE')
    await expect(fig.locator('[data-row="datagram"]')).toContainText('1 byte discarded')
    await expect(fig).toContainText('none lines up with a message')
    await fig.getByRole('button', { name: '16 bytes' }).click()
    await expect(fig.locator('[data-row="datagram"]')).not.toContainText('discarded')
    await expect(fig).toContainText('Byte stream: 1 read')
  })
})
