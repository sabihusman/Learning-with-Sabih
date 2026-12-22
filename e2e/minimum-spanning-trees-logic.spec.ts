import { test, expect } from '@playwright/test'
import { E, SORTED, V, queueView, runKruskal, runPrim } from '../app/components/mstData'
import { EDGES, NODE_IDS } from '../app/components/graphData'
import { runDijkstra } from '../app/components/dijkstraData'

// Invariants for the Minimum Spanning Trees figure: Kruskal and Prim from every start
// give the same tree of V - 1 edges, that tree is the cheapest of all spanning trees
// (checked by brute force over every set of V - 1 edges), and the worked numbers the
// page quotes come from the run.

function connects(keys: string[]) {
  const parent = new Map(NODE_IDS.map((id) => [id, id]))
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!))
  for (const k of keys) {
    const [a, b] = k.split('-')
    parent.set(find(a), find(b))
  }
  return new Set(NODE_IDS.map(find)).size === 1
}

function bruteForceBest() {
  let best = Infinity
  let count = 0
  const pick = (start: number, chosen: typeof SORTED) => {
    if (chosen.length === V - 1) {
      if (connects(chosen.map((e) => e.key))) {
        const w = chosen.reduce((s, e) => s + e.w, 0)
        if (w < best) {
          best = w
          count = 0
        }
        if (w === best) count += 1
      }
      return
    }
    for (let i = start; i < SORTED.length; i += 1) pick(i + 1, [...chosen, SORTED[i]])
  }
  pick(0, [])
  return { best, count }
}

test.describe('minimum spanning trees logic', () => {
  test('Kruskal takes 7 edges for a total of 20, rejecting only A-B', () => {
    const { frames, taken, total } = runKruskal()
    expect(taken).toEqual(['D-E', 'B-E', 'F-H', 'A-D', 'E-F', 'G-H', 'B-C'])
    expect(total).toBe(20)
    expect(frames.filter((f) => f.result === 'rejected').map((f) => f.current)).toEqual(['A-B'])
    const last = frames.at(-1)!
    expect([last.groups, last.examined, E - last.examined]).toEqual([1, 8, 3])
  })

  test('no spanning tree is cheaper than 20, and only one costs 20', () => {
    const { best, count } = bruteForceBest()
    expect([best, count]).toEqual([20, 1])
    const kruskal = [...runKruskal().taken].sort()
    for (const s of NODE_IDS) {
      const r = runPrim(s)
      expect(r.total).toBe(20)
      expect([...r.taken].sort()).toEqual(kruskal)
      expect(r.order).toHaveLength(V)
    }
  })

  test('not a shortest-path tree: A to G is 13 in the tree, 10 by Dijkstra, whose tree weighs 25', () => {
    const tree = runKruskal().taken
    const w = new Map(EDGES.map((e) => [[e.from, e.to].sort().join('-'), e.weight]))
    // The only route in a tree: walk from A, never back along the edge just used.
    const route = (at: string, goal: string, from: string | null): number | null => {
      if (at === goal) return 0
      for (const k of tree) {
        const [a, b] = k.split('-')
        const next = a === at ? b : b === at ? a : null
        if (!next || next === from) continue
        const rest = route(next, goal, at)
        if (rest !== null) return w.get(k)! + rest
      }
      return null
    }
    expect(route('A', 'G', null)).toBe(13)
    const { dist, pred } = runDijkstra('A')
    expect(dist.get('G')).toBe(10)
    let spt = 0
    for (const [node, p] of pred) spt += w.get([node, p].sort().join('-'))!
    expect(spt).toBe(25)
  })

  test('Prim from A: adds ADEBFHGC, 11 pushes, 8 pops, 1 stale', () => {
    const { frames, order } = runPrim('A')
    expect(order.join('')).toBe('ADEBFHGC')
    const last = frames.at(-1)!
    expect([last.pushes, last.pops, last.stale]).toEqual([11, 8, 1])
    expect(frames.filter((f) => f.result === 'stale').map((f) => f.current)).toEqual(['A-B'])
    expect(queueView(last).map((e) => `${e.node}${e.d}`)).toEqual(['C-F6', 'D-G7', 'E-H8'])
  })
})

test('minimum spanning trees figure: both runs end on the same tree', async ({ page }) => {
  await page.goto('/topics/minimum-spanning-trees/')
  const fig = page.locator('figure')
  const stepBtn = page.getByRole('button', { name: 'Step', exact: true })
  while (await stepBtn.isEnabled()) await stepBtn.click()
  await expect(fig).toContainText('total weight 20')
  await expect(page.getByTestId('mst-list').locator('[data-state="rejected"]')).toHaveText(/A-B/)
  await page.getByRole('button', { name: 'Prim', exact: true }).click()
  while (await stepBtn.isEnabled()) await stepBtn.click()
  await expect(fig).toContainText('11 pushes, 8 pops (1 stale)')
  await expect(page.getByTestId('mst-list').locator('[data-state="stale"]')).toHaveCount(3)
})
