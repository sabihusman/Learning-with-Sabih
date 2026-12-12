import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import { ALGORITHMS, CUSTOMERS, ORDERS, SCALE, buildFrames, workAtScale } from '../app/components/joinAlgoData'
import { SCENARIOS, choosePlan, crossover, explain, planCost } from '../app/components/explainData'
import { p1Costs, p2Cost, p2OrderById } from '../app/components/queryPlanData'

// Pure-logic checks for the join-algorithm and EXPLAIN figures (item 54), then figure
// checks, plus the two numbers the page quotes from the original figure.

const last = <T,>(xs: T[]) => xs[xs.length - 1]

test.describe('join algorithms', () => {
  const expected = ORDERS.map((o) => `${o.id} + ${CUSTOMERS.find((c) => c.id === o.customer)!.name}`).sort()

  test('all three produce the same six joined rows', () => {
    for (const a of ALGORITHMS) expect([...last(buildFrames(a.id)).output].sort()).toEqual(expected)
  })

  test('work: 24 comparisons, 10 inserts and lookups, 8 comparisons', () => {
    const work = Object.fromEntries(ALGORITHMS.map((a) => [a.id, last(buildFrames(a.id)).work]))
    expect(work).toEqual({ nested: 24, hash: 10, merge: 8 })
    expect(work.nested).toBe(ORDERS.length * CUSTOMERS.length)
    expect(work.hash).toBe(ORDERS.length + CUSTOMERS.length)
    expect(work.merge).toBeLessThanOrEqual(ORDERS.length + CUSTOMERS.length)
    // the hash join builds before it probes
    const phases = buildFrames('hash').map((f) => f.phase)
    expect(phases.lastIndexOf('build')).toBeLessThan(phases.indexOf('probe'))
  })

  test('at 100,000 orders and 1,000 customers: 100,000,000 against 101,000', () => {
    expect(workAtScale('nested', SCALE.orders, SCALE.customers)).toBe(100000000)
    expect(workAtScale('hash', SCALE.orders, SCALE.customers)).toBe(101000)
    expect(workAtScale('merge', SCALE.orders, SCALE.customers)).toBe(101000)
  })
})

test.describe('estimates and actuals', () => {
  test('the planner picks the lower estimated cost, and the plans cross near 26,800 customers', () => {
    for (const n of [1, 50, 1000, 26829, 26830, 60000, 100000]) {
      const chosen = choosePlan(n)
      const other = chosen === 'nested' ? 'hash' : 'nested'
      expect(planCost(chosen, n)).toBeLessThanOrEqual(planCost(other, n))
    }
    expect([choosePlan(50), choosePlan(60000)]).toEqual(['nested', 'hash'])
    expect(crossover()).toBe(26830)
  })

  test('the three scenarios: plan, time, and the plan not taken', () => {
    const rows = SCENARIOS.map((s) => {
      const x = explain(s.id)
      return `${s.id}: ${x.planName} ${Math.round(x.actualMs)} ms, other ${Math.round(x.otherPlan.actualMs)} ms, rows ${x.estimatedRows} est ${x.actualRows} actual`
    })
    expect(rows).toEqual([
      'few: Nested Loop 104 ms, other 2300 ms, rows 1000 est 1000 actual',
      'stale: Nested Loop 5080 ms, other 2360 ms, rows 1000 est 1200000 actual',
      'refreshed: Hash Join 2360 ms, other 5080 ms, rows 1200000 est 1200000 actual',
    ])
    expect(explain('stale').misestimate).toBe(1200)
  })

  test('steps run one after another and add up to the total', () => {
    for (const s of SCENARIOS) {
      const x = explain(s.id)
      expect(x.steps[0].startMs).toBe(0)
      for (let i = 1; i < x.steps.length; i += 1) expect(x.steps[i].startMs).toBeCloseTo(x.steps[i - 1].endMs, 9)
      expect(last(x.steps).endMs).toBeCloseTo(x.actualMs, 9)
    }
  })

  test('the first figure: the index wins up to 4 matches of 20; join orders cost 300 and 5,250 rows', () => {
    expect([1, 2, 3, 4, 5, 10, 20].map((m) => p1Costs(m).chosen)).toEqual(['index', 'index', 'index', 'index', 'scan', 'scan', 'scan'])
    expect([p2Cost(p2OrderById('good')), p2Cost(p2OrderById('bad'))]).toEqual([300, 5250])
  })
})

test.describe('query planning figures', () => {
  test('join algorithms: stepping, running to the end, switching', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/query-planning/', 1)
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'work so far')).toHaveText('4 comparisons')
    await expect(readoutValue(page, 'joined rows so far')).toHaveText('1')
    await fig.getByRole('button', { name: 'Run to the end' }).click()
    await expect(readoutValue(page, 'work so far')).toHaveText('24 comparisons')
    await expect(fig.locator('ol li')).toHaveCount(6)

    await fig.getByRole('button', { name: 'Hash join', exact: true }).click()
    await fig.getByRole('button', { name: 'Run to the end' }).click()
    await expect(readoutValue(page, 'work so far')).toHaveText('10 inserts and lookups')
    await fig.getByRole('button', { name: 'Merge join', exact: true }).click()
    await step.click()
    await expect(fig).toContainText('orders, sorted by customer')
    await fig.getByRole('button', { name: 'Run to the end' }).click()
    await expect(readoutValue(page, 'work so far')).toHaveText('8 comparisons')
  })

  test('EXPLAIN shows estimates only; EXPLAIN ANALYZE shows the miss', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/query-planning/', 2)
    await expect(readoutValue(page, 'actual time')).toHaveText('not run')
    await expect(readoutValue(page, 'plan chosen')).toHaveText('Nested Loop')
    await fig.getByRole('button', { name: 'Statistics out of date' }).click()
    await expect(readoutValue(page, 'actual time')).toHaveText('not run')
    await fig.getByRole('button', { name: 'EXPLAIN ANALYZE', exact: true }).click()
    await expect(readoutValue(page, 'actual time')).toHaveText('5,080 ms')
    await expect(readoutValue(page, 'actual rows out')).toHaveText('1,200,000')
    await expect(fig.locator('td[data-off="yes"]')).toHaveCount(3)
    await fig.getByRole('button', { name: 'Statistics refreshed' }).click()
    await expect(readoutValue(page, 'plan chosen')).toHaveText('Hash Join')
    await expect(readoutValue(page, 'actual time')).toHaveText('2,360 ms')
    await expect(fig.locator('td[data-off="yes"]')).toHaveCount(0)
  })
})
