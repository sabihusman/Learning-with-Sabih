import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { OPERATIONS, PLANS, SHAPES, USERS, WIDE, attempt, contradictions, priceFacts, startTables } from '../app/components/anomalyData'
import { placesPriceLives, tableCount } from '../app/components/normalizationData'

// Pure-logic checks for the "three operations, two shapes" figure (item 55), then
// figure checks.

test.describe('anomaly logic', () => {
  test('the two shapes hold the same facts to begin with', () => {
    expect(priceFacts(startTables('wide'))).toEqual(priceFacts(startTables('split')))
    expect(priceFacts(startTables('wide'))).toEqual(['free=0', 'pro=20', 'team=50'])
    // joining users to plans gives back the wide table
    const rejoined = USERS.map((u) => ({ ...u, plan_price: PLANS.find((p) => p.plan === u.plan)!.plan_price }))
    expect(rejoined).toEqual(WIDE)
    expect(contradictions(startTables('wide'))).toEqual([])
  })

  test('on the wide table each operation causes its own anomaly', () => {
    const results = OPERATIONS.map((o) => attempt('wide', o.id))
    expect(results.map((r) => r.anomaly)).toEqual(['update anomaly', 'insertion anomaly', 'deletion anomaly'])
    expect(results.map((r) => r.anomaly)).toEqual(OPERATIONS.map((o) => o.anomaly))
    const [update, insert, remove] = results
    // update: two prices for pro, and nothing else disturbed
    expect(update.clash).toEqual(['pro'])
    expect(priceFacts(update.tables)).toEqual(['free=0', 'pro=20', 'pro=25', 'team=50'])
    // insert: refused, the table unchanged, and max is not on record
    expect(insert.rejected).toBeTruthy()
    expect(insert.tables).toEqual(startTables('wide'))
    // delete: Dan is gone, and so is the only record of the team price
    expect(remove.tables.wide!.map((r) => r.name)).toEqual(['Ava', 'Ben', 'Cara'])
    expect(remove.lost).toEqual(['team=50'])
  })

  test('on the split tables none of them does', () => {
    const results = OPERATIONS.map((o) => attempt('split', o.id))
    expect(results.map((r) => r.anomaly)).toEqual([null, null, null])
    const [update, insert, remove] = results
    expect(priceFacts(update.tables)).toEqual(['free=0', 'pro=25', 'team=50'])
    expect(priceFacts(insert.tables)).toEqual(['free=0', 'max=80', 'pro=20', 'team=50'])
    expect(remove.tables.users!.map((r) => r.name)).toEqual(['Ava', 'Ben', 'Cara'])
    expect(priceFacts(remove.tables)).toEqual(['free=0', 'pro=20', 'team=50'])
  })

  test('an attempt never changes the starting rows', () => {
    for (const s of SHAPES) for (const o of OPERATIONS) attempt(s.id, o.id)
    expect(WIDE[0].plan_price).toBe(20)
    expect(PLANS.map((p) => p.plan)).toEqual(['free', 'pro', 'team'])
  })

  test('the first figure: one table then three, and the price ends in one place', () => {
    expect([0, 3, 4, 5].map(tableCount)).toEqual([1, 1, 3, 3])
    expect(placesPriceLives(1)).toBeGreaterThan(1)
    expect(placesPriceLives(5)).toBe(1)
  })
})

test.describe('anomaly figure', () => {
  test('all three anomalies on the wide table, none on the split', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/normalization/', 1)
    const press = (name: string) => fig.getByRole('button', { name, exact: true }).click()
    await expect(readoutValue(page, 'result')).toHaveText('none yet')

    await press('Raise the pro price to 25')
    await expect(readoutValue(page, 'result')).toHaveText('update anomaly')
    await expect(fig.locator('tr[data-state="clash"]')).toHaveCount(2)
    await press('Add a max plan at 80, with no users yet')
    await expect(readoutValue(page, 'result')).toHaveText('insertion anomaly')
    await expect(fig).toContainText('-- refused: user_id is the key of this table and cannot be empty')
    await press('Delete Dan, who has cancelled')
    await expect(readoutValue(page, 'result')).toHaveText('deletion anomaly')
    await expect(readoutValue(page, 'plan prices on record')).toHaveText('free=0, pro=20')

    await press('Split into users and plans')
    await expect(readoutValue(page, 'result')).toHaveText('no anomaly')
    await expect(readoutValue(page, 'plan prices on record')).toHaveText('free=0, pro=20, team=50')
    await press('Add a max plan at 80, with no users yet')
    await expect(fig.locator('table[data-table="plans"] tbody tr')).toHaveCount(4)
    await press('Undo')
    await expect(fig.locator('table[data-table="plans"] tbody tr')).toHaveCount(3)
  })
})
