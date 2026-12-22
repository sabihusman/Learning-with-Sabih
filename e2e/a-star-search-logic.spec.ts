import { test, expect } from '@playwright/test'
import { COLS, GOAL, ROWS, START, cellId, colOf, isWall, manhattan, rowOf, runSearch, stepCost } from '../app/components/astarData'

// Invariants for the A* figure: the Manhattan guess never overestimates the true cost
// left (checked against exact costs from a Bellman-Ford pass), A* matches Dijkstra's
// cost while expanding fewer cells, the overestimating guess pays more, and the
// numbers the page quotes come from the run.

const cells = Array.from({ length: ROWS * COLS }, (_, i) => i).filter((id) => !isWall(id))
const moves = (id: number) =>
  [[-1, 0], [0, 1], [1, 0], [0, -1]]
    .map(([dr, dc]) => [rowOf(id) + dr, colOf(id) + dc])
    .filter(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS)
    .map(([r, c]) => cellId(r, c))
    .filter((n) => !isWall(n))

// Exact cost from every cell to the goal; a move costs what it costs to enter its target.
function costToGoal() {
  const d = new Map(cells.map((id) => [id, id === GOAL ? 0 : Infinity]))
  for (let i = 0; i < cells.length; i += 1) {
    for (const u of cells) for (const v of moves(u)) if (stepCost(v) + d.get(v)! < d.get(u)!) d.set(u, stepCost(v) + d.get(v)!)
  }
  return d
}

test.describe('a* search logic', () => {
  // The engine never reopens a closed cell, so A* here depends on consistency, not only
  // on never overestimating.
  test('Manhattan distance never overestimates, and never drops by more than a move costs', () => {
    const exact = costToGoal()
    for (const id of cells) {
      expect(manhattan(id)).toBeLessThanOrEqual(exact.get(id)!)
      for (const n of moves(id)) expect(manhattan(id)).toBeLessThanOrEqual(stepCost(n) + manhattan(n))
    }
    expect(manhattan(GOAL)).toBe(0)
    expect(exact.get(START)).toBe(13)
    // So every cell A* closes already has its cheapest cost from the start.
    const cheapest = runSearch('Dijkstra').frames.at(-1)!.g
    const last = runSearch('A*').frames.at(-1)!
    for (const id of last.closed) expect(last.g.get(id)).toBe(cheapest.get(id))
  })

  test('A* matches Dijkstra on cost with fewer cells; the overestimate pays more', () => {
    const dj = runSearch('Dijkstra')
    const as = runSearch('A*')
    const over = runSearch('Overestimate')
    expect([dj.cost, dj.expanded]).toEqual([13, 54])
    expect([as.cost, as.expanded]).toEqual([13, 31])
    expect([over.cost, over.expanded]).toEqual([15, 8])
  })

  test('each path is a chain of legal moves from S to G whose costs add up', () => {
    for (const mode of ['Dijkstra', 'A*', 'Overestimate']) {
      const { path, cost } = runSearch(mode)
      expect(path[0]).toBe(START)
      expect(path.at(-1)).toBe(GOAL)
      let sum = 0
      for (let i = 1; i < path.length; i += 1) {
        expect(moves(path[i - 1])).toContain(path[i])
        sum += stepCost(path[i])
      }
      expect(sum).toBe(cost)
    }
  })
})

test('a* figure: A* then Overestimate', async ({ page }) => {
  await page.goto('/topics/a-star-search/')
  const fig = page.locator('figure')
  const stepBtn = page.getByRole('button', { name: 'Step', exact: true })
  while (await stepBtn.isEnabled()) await stepBtn.click()
  await expect(fig).toContainText('31 cells expanded')
  await expect(page.getByTestId('astar-grid').locator('[data-state="path"]')).toHaveCount(14)
  await page.getByRole('button', { name: 'Overestimate', exact: true }).click()
  while (await stepBtn.isEnabled()) await stepBtn.click()
  await expect(fig).toContainText('the path found costs 15')
})
