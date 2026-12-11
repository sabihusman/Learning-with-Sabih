import { test, expect } from '@playwright/test'
import {
  ARRAY_CAPACITY,
  LINE_BYTES,
  NODE_LINES,
  NEW_NODE_LINE,
  N,
  VALUES,
  arrayStates,
  growthTrace,
  listStates,
  memoryMap,
} from '../app/components/linkedListData'

// Pure-logic checks for the Linked List vs Array figures (item 36), then figure checks.

const lastOf = <T,>(xs: T[]) => xs[xs.length - 1]

test.describe('linked list logic', () => {
  test('memory model: the array fits one line; every node has its own line', () => {
    expect(ARRAY_CAPACITY).toBe(8)
    expect(LINE_BYTES).toBe(64)
    const used = [...NODE_LINES, NEW_NODE_LINE, 0]
    expect(new Set(used).size).toBe(used.length)
    const map = memoryMap()
    expect(map.filter(Boolean)).toHaveLength(N + 2)
    NODE_LINES.forEach((line, i) => expect(map[line]).toEqual({ kind: 'node', id: i, value: VALUES[i] }))
  })

  test('operation costs the page quotes', () => {
    const front = { a: lastOf(arrayStates('front', 0)), l: lastOf(listStates('front', 0)) }
    expect(front.a.shifts).toBe(7)
    expect(front.l.pointers).toBe(2)
    expect(front.a.lines).toEqual([0])
    expect(front.l.lines).toEqual([NEW_NODE_LINE])

    const access6 = { a: lastOf(arrayStates('access', 6)), l: lastOf(listStates('access', 6)) }
    expect(access6.a.lines).toHaveLength(1)
    expect(access6.l.walked).toBe(6)
    expect(access6.l.lines).toHaveLength(7)

    // reaching index i reads nodes 0..i: i + 1 lines, while the array always reads one
    for (let i = 0; i < N; i += 1) {
      expect(lastOf(listStates('access', i)).lines).toHaveLength(i + 1)
      expect(lastOf(arrayStates('access', i)).lines).toHaveLength(1)
    }

    const middle = { a: lastOf(arrayStates('middle', 0)), l: lastOf(listStates('middle', 0)) }
    expect(middle.a.shifts).toBe(4)
    expect(middle.l.lines).toHaveLength(4) // nodes 0, 1, 2 and the new node
    const del = { a: lastOf(arrayStates('delete', 0)), l: lastOf(listStates('delete', 0)) }
    expect(del.a.shifts).toBe(3)
    expect(del.l.lines).toHaveLength(4) // nodes 0, 1, 2 and the deleted node 3
  })

  test('growth: doubling copies 15 and writes 31 over 16 appends; growing by one copies 120', () => {
    const dbl = growthTrace('double')
    expect(lastOf(dbl)).toMatchObject({ length: 16, capacity: 16, copies: 15, writes: 31 })
    expect(dbl.filter((f) => f.resized).map((f) => f.copied)).toEqual([1, 2, 4, 8])
    const one = growthTrace('one')
    expect(lastOf(one)).toMatchObject({ length: 16, capacity: 16, copies: 120, writes: 136 })
    expect((136 / 16).toFixed(2)).toBe('8.50')
  })

  test('doubling: writes per append stay below 3 and copies below 2n, at every n up to 5000', () => {
    const frames = growthTrace('double', 5000).slice(1)
    let peak = 0
    for (const f of frames) {
      expect(f.writes / f.length).toBeLessThan(3)
      expect(f.copies).toBeLessThan(2 * f.length)
      peak = Math.max(peak, f.writes / f.length)
    }
    expect(peak).toBeGreaterThan(2.9) // the bound is tight, just after each resize
    // the 16-append run peaks at append 9: 24 writes, 2.67 per append
    const at9 = growthTrace('double')[9]
    expect(at9).toMatchObject({ copies: 15, writes: 24 })
  })

  test('growing by one: copies are n(n - 1) / 2', () => {
    for (const n of [1, 2, 16, 100]) expect(lastOf(growthTrace('one', n)).copies).toBe((n * (n - 1)) / 2)
  })
})

test.describe('linked list figures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/linked-list-vs-array/')
  })

  test('access index 6 lights 1 array line and 7 list lines', async ({ page }) => {
    const fig = page.locator('figure').first()
    await fig.getByRole('button', { name: 'Access by index' }).click()
    await fig.getByRole('button', { name: '6', exact: true }).click()
    for (let i = 0; i < 6; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig.locator('g[data-touched="yes"]')).toHaveCount(8)
  })

  test('growing array: both modes run to their totals', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    await fig.getByRole('button', { name: 'Step' }).click()
    for (let i = 0; i < 15; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig).toContainText('16 appends: 31 writes in all, 1.94 per append.')
    await fig.getByRole('button', { name: 'Grow by one' }).click()
    for (let i = 0; i < 16; i += 1) await fig.getByRole('button', { name: 'Step' }).click()
    await expect(fig).toContainText('16 appends: 136 writes in all, 8.50 per append.')
  })
})
