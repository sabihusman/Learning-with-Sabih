import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import { INDEX, LEAF_SIZE, LEAVES, QUERIES, ROOT_KEYS, ROWS, buildFrames, childFor } from '../app/components/indexData'
import { DEFAULT_ID, FANOUT, SIZES, lookupPath, scanPages, treeDepth, treeLevels } from '../app/components/btreeScaleData'
import { ENTRIES, QUERIES as COMPOSITE_QUERIES, queryById, runQuery } from '../app/components/compositeIndexData'

// Pure-logic checks for the three Indexes figures (item 53), then figure checks.

type Query = { type: string; value?: number; lo?: number; hi?: number }
const last = <T,>(xs: T[]) => xs[xs.length - 1]
const scanMatches = (q: Query) =>
  ROWS.filter((r) => (q.type === 'eq' ? r.score === q.value : r.score >= q.lo! && r.score <= q.hi!)).map((r) => r.id)

test.describe('the small B+-tree', () => {
  test('leaves hold every entry in order; the root holds the first key of each later leaf', () => {
    expect(LEAVES.flat().map((e) => e.score)).toEqual(INDEX.map((e) => e.score))
    expect(INDEX.map((e) => e.score)).toEqual([...ROWS.map((r) => r.score)].sort((a, b) => a - b))
    for (const leaf of LEAVES) expect(leaf.length).toBeLessThanOrEqual(LEAF_SIZE)
    expect(ROOT_KEYS).toEqual([23, 41, 56])
    expect(ROOT_KEYS).toEqual(LEAVES.slice(1).map((leaf) => leaf[0].score))
  })

  test('the root sends every value to the leaf whose key range holds it', () => {
    for (let value = 0; value <= 70; value += 1) {
      const leaf = LEAVES[childFor(value)]
      const next = LEAVES[childFor(value) + 1]
      // nothing in this leaf's later neighbours is at or below the value's leaf start
      if (childFor(value) > 0) expect(leaf[0].score).toBeLessThanOrEqual(value)
      if (next) expect(next[0].score).toBeGreaterThan(value)
    }
  })

  test('an index lookup finds exactly the rows a full scan finds, for every value and many ranges', () => {
    const queries: Query[] = []
    for (let value = 0; value <= 70; value += 1) queries.push({ type: 'eq', value })
    for (let lo = 0; lo <= 66; lo += 3) for (let hi = lo; hi <= 70; hi += 4) queries.push({ type: 'range', lo, hi })
    for (const q of queries) {
      const byIndex = last(buildFrames(q, true))
      const byScan = last(buildFrames(q, false))
      expect([...byIndex.matched].sort((a, b) => a - b)).toEqual(scanMatches(q))
      expect([...byScan.matched].sort((a, b) => a - b)).toEqual(scanMatches(q))
      expect(byScan.examined).toBe(ROWS.length)
      // the index reads only the rows that match, and never more nodes than the tree has
      expect(byIndex.examined).toBe(scanMatches(q).length)
      expect(byIndex.nodesRead).toBeGreaterThanOrEqual(2)
      expect(byIndex.nodesRead).toBeLessThanOrEqual(1 + LEAVES.length)
    }
  })

  test('the preset queries: nodes and rows read', () => {
    const summary = QUERIES.map((q) => {
      const end = last(buildFrames(q, true))
      return `${q.id}: ${end.nodesRead} nodes, ${end.examined} rows`
    })
    expect(summary).toEqual(['eq44: 2 nodes, 1 rows', 'eq8: 2 nodes, 1 rows', 'eq50: 2 nodes, 0 rows', 'r30_50: 3 nodes, 5 rows', 'r10_25: 3 nodes, 4 rows'])
    // a range crosses to the next leaf by its link, not by going back to the root
    const phases = buildFrames(QUERIES[3], true).map((f) => f.phase)
    expect(phases.filter((p) => p === 'root')).toHaveLength(1)
    expect(phases).toContain('link')
  })
})

test.describe('the tree at scale', () => {
  // Build the levels for real by chunking, and compare with the arithmetic.
  function builtPath(n: number, id: number) {
    let level: number[][] = []
    for (let first = 1; first <= n; first += FANOUT) level.push([first, Math.min(n, first + FANOUT - 1)])
    const levels = [level]
    while (level.length > 1) {
      const up: number[][] = []
      for (let i = 0; i < level.length; i += FANOUT) up.push([level[i][0], level[Math.min(level.length, i + FANOUT) - 1][1]])
      levels.unshift(up)
      level = up
    }
    return levels.map((nodes) => {
      const nodeIndex = nodes.findIndex(([first, lastId]) => id >= first && id <= lastId)
      return { nodeIndex, nodesAtLevel: nodes.length, first: nodes[nodeIndex][0], last: nodes[nodeIndex][1] }
    })
  }

  test('depth 1, 2 and 3 for 14, 10,000 and 1,000,000 rows; scans read 1, 100 and 10,000 pages', () => {
    expect(SIZES.map((n) => treeDepth(n))).toEqual([1, 2, 3])
    expect(SIZES.map((n) => treeLevels(n).join('/'))).toEqual(['1', '1/100', '1/100/10000'])
    expect(SIZES.map(scanPages)).toEqual([1, 100, 10000])
    // one more row than a level can hold adds a level
    expect([treeDepth(100), treeDepth(101), treeDepth(10000), treeDepth(10001)]).toEqual([1, 2, 2, 3])
  })

  test('the lookup path matches a tree built by chunking, including a ragged size', () => {
    for (const n of [14, 10000, 12345, 1000000]) {
      for (const id of [1, 2, Math.ceil(n / 3), DEFAULT_ID[n as keyof typeof DEFAULT_ID] ?? 777, n - 1, n]) {
        const path = lookupPath(n, id)
        const built = builtPath(n, id)
        expect(path.map((p) => [p.nodeIndex, p.nodesAtLevel, p.first, p.last])).toEqual(built.map((b) => [b.nodeIndex, b.nodesAtLevel, b.first, b.last]))
        // each chosen slot is the next node down, and the leaf's slot is the id itself
        for (let i = 0; i < path.length - 1; i += 1) expect([path[i].slotFirst, path[i].slotLast]).toEqual([path[i + 1].first, path[i + 1].last])
        expect([last(path).slotFirst, last(path).slotLast]).toEqual([id, id])
        for (const p of path) expect(p.slots).toBeLessThanOrEqual(FANOUT)
      }
    }
  })
})

test.describe('the composite index', () => {
  test('entries are sorted by last name, then first name', () => {
    const keys = ENTRIES.map((e) => `${e.last} ${e.first}`)
    expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b, 'en')))
    expect(ENTRIES).toHaveLength(12)
  })

  test('a query on the leading column reads its matches and one more; without it, every entry', () => {
    const summary = COMPOSITE_QUERIES.map((q) => {
      const r = runQuery(q)
      return `${q.id}: ${r.read.length} read, ${r.matched.length} match, jump ${r.canJump}, together ${r.contiguous}`
    })
    expect(summary).toEqual([
      'last: 4 read, 3 match, jump true, together true',
      'both: 2 read, 1 match, jump true, together true',
      'first: 12 read, 3 match, jump false, together false',
      'range: 4 read, 4 match, jump true, together true',
    ])
    // every match is among the entries read
    for (const q of COMPOSITE_QUERIES) {
      const r = runQuery(q)
      for (const pos of r.matched) expect(r.read).toContain(pos)
    }
    expect(runQuery(queryById('first')).matched.map((pos) => ENTRIES[pos].last)).toEqual(['Ahmed', 'Khan', 'Lopez'])
  })
})

test.describe('indexes figures', () => {
  test('figure 1: full scan, then the tree lookup, then a range across two leaves', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/indexes/')
    await clickTimes(step, 14)
    await expect(readoutValue(page, 'table rows read')).toHaveText('14')
    await expect(readoutValue(page, 'index nodes read')).toHaveText('0')

    await fig.getByRole('button', { name: 'off', exact: true }).click()
    await expect(fig.locator('g[data-leaf]')).toHaveCount(4)
    await step.click()
    await expect(fig.locator('g[data-root]')).toHaveAttribute('data-root', 'current')
    await expect(fig).toContainText('44 is at least 41 and below 56, so follow pointer 3')
    await clickTimes(step, 2)
    await expect(readoutValue(page, 'table rows read')).toHaveText('1')
    await expect(readoutValue(page, 'index nodes read')).toHaveText('2')

    await fig.getByLabel('Query').selectOption('r30_50')
    await clickTimes(step, 9)
    await expect(readoutValue(page, 'index nodes read')).toHaveText('3')
    await expect(readoutValue(page, 'matches')).toHaveText('5')
    await expect(step).toBeDisabled()
  })

  test('figure 2: depth and pages at three sizes', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/indexes/', 1)
    await expect(readoutValue(page, 'tree depth')).toHaveText('1')
    await fig.getByRole('button', { name: '10,000', exact: true }).click()
    await expect(readoutValue(page, 'tree depth')).toHaveText('2')
    await expect(readoutValue(page, 'full scan pages read')).toHaveText('100')
    await fig.getByRole('button', { name: '1,000,000', exact: true }).click()
    await expect(readoutValue(page, 'index pages read')).toHaveText('3')
    await expect(readoutValue(page, 'full scan pages read')).toHaveText('10,000')
    await expect(fig.locator('g[data-node]')).toHaveCount(3)
    await expect(fig).toContainText('pointer 43: ids 420,001 to 430,000')
    await expect(fig).toContainText('leaf 4,243 of 10,000')
  })

  test('figure 3: the leftmost-prefix rule', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/indexes/', 2)
    await expect(readoutValue(page, 'index entries read')).toHaveText('4 of 12')
    await fig.getByRole('button', { name: "first_name = 'Sara'", exact: true }).click()
    await expect(readoutValue(page, 'index entries read')).toHaveText('12 of 12')
    await expect(readoutValue(page, 'can jump to the first match')).toHaveText('no')
    await expect(fig.locator('tr[data-state="match"]')).toHaveCount(3)
    await fig.getByRole('button', { name: "last_name = 'Khan' AND first_name = 'Sara'", exact: true }).click()
    await expect(readoutValue(page, 'index entries read')).toHaveText('2 of 12')
  })
})
