import { test, expect } from '@playwright/test'
import { E, V, heapPop, heapPush, runDijkstra } from '../app/components/dijkstraData'
import { EDGES, NODE_IDS } from '../app/components/graphData'

// Invariants for the Dijkstra figure: the heap is a valid min-heap after every
// operation, the queue-driven run gives true shortest distances (checked against an
// independent Bellman-Ford), and every pop that is not stale finalizes a node.

const less = (x: { d: number; node: string }, y: { d: number; node: string }) => x.d < y.d || (x.d === y.d && x.node < y.node)

function bellmanFord(source: string) {
  const dist = new Map(NODE_IDS.map((id) => [id, id === source ? 0 : Infinity]))
  for (let i = 0; i < NODE_IDS.length - 1; i += 1) {
    for (const { from, to, weight } of EDGES) {
      if (dist.get(from)! + weight < dist.get(to)!) dist.set(to, dist.get(from)! + weight)
      if (dist.get(to)! + weight < dist.get(from)!) dist.set(from, dist.get(to)! + weight)
    }
  }
  return dist
}

test.describe('dijkstra logic', () => {
  test('the heap keeps the min-heap property through pushes and pops', () => {
    let h: { d: number; node: string }[] = []
    const entries = [9, 3, 7, 3, 12, 1, 8, 5].map((d, i) => ({ d, node: 'ABCDEFGH'[i] }))
    const valid = () => h.every((e, i) => i === 0 || !less(e, h[(i - 1) >> 1]))
    for (const e of entries) {
      h = heapPush(h, e)
      expect(valid()).toBe(true)
    }
    const out: string[] = []
    while (h.length) {
      const r = heapPop(h)
      h = r.heap
      out.push(`${r.top.d}${r.top.node}`)
      expect(valid()).toBe(true)
    }
    expect(out).toEqual(['1F', '3B', '3D', '5H', '7C', '8G', '9A', '12E'])
  })

  test('from every source, distances match an independent Bellman-Ford', () => {
    for (const s of NODE_IDS) {
      const { dist } = runDijkstra(s)
      const bf = bellmanFord(s)
      for (const id of NODE_IDS) expect(dist.get(id)).toBe(bf.get(id))
    }
  })

  test('every non-stale pop finalizes a node; pushes = pops; at most one push per relaxation', () => {
    for (const s of NODE_IDS) {
      const { frames, order } = runDijkstra(s)
      const f = frames.at(-1)!
      expect(order).toHaveLength(V)
      expect(f.pops).toBe(f.pushes)
      expect(f.pops - f.stale).toBe(V)
      expect(f.pushes).toBeLessThanOrEqual(1 + 2 * E)
    }
  })

  test('from A: finalize order ADBEFCHG, one stale entry (12, H)', () => {
    const { frames, order, dist } = runDijkstra('A')
    expect(order.join('')).toBe('ADBEFCHG')
    expect(NODE_IDS.map((id) => `${id}${dist.get(id)}`).join(' ')).toBe('A0 B4 C9 D3 E4 F7 G10 H9')
    const stale = frames.filter((f) => f.staleEntry)
    expect(stale.map((f) => `${f.popped!.d}${f.popped!.node}`)).toEqual(['12H'])
    const last = frames.at(-1)!
    expect([last.pushes, last.pops, last.stale, last.peak]).toEqual([9, 9, 1, 4])
  })
})

test('dijkstra figure: the queue panel shows the heap and the stale pop', async ({ page }) => {
  await page.goto('/topics/dijkstra/')
  const queue = page.getByTestId('dj-queue')
  await expect(queue).toHaveAttribute('data-size', '1')
  const stepBtn = page.getByRole('button', { name: 'Step', exact: true })
  while (await stepBtn.isEnabled()) await stepBtn.click()
  await expect(page.locator('figure')).toContainText('9 pushes, 9 pops (1 stale)')
  await expect(queue).toHaveAttribute('data-size', '0')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  for (let i = 0; i < 15; i += 1) await stepBtn.click()
  await expect(queue.locator('[data-stale="true"]')).toHaveText(/\(12, H\)/)
  await expect(queue.locator('[data-top="true"]')).toHaveText(/\(9, C\)/)
})
