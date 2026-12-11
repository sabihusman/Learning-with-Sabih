import { test, expect } from '@playwright/test'
import {
  SPLIT_DEPOSITS,
  SPLIT_STEPS,
  START_BALANCE,
  guaranteeViolations,
  scheduleFor,
  readsUpTo,
  splitBrainFrames,
  totalStepsFor,
} from '../app/components/replicationData'

// Pure-logic checks for the additions of item 42: the named read guarantees measured
// on the existing stream, and the partition (split-brain) scenario. Then figure checks.

const lastOf = <T,>(xs: T[]) => xs[xs.length - 1]
const valueOf = (frame: { nodes: { id: string; value: number }[] }, id: string) => frame.nodes.find((n) => n.id === id)!.value

test.describe('replication guarantees', () => {
  test('async: 8 of 14 reads stale; the two examples the page quotes', () => {
    const sched = scheduleFor('async')
    const reads = readsUpTo(sched, sched.totalSteps)
    expect(reads).toHaveLength(14)
    expect(reads.filter((r) => r.stale)).toHaveLength(8)
    const v = guaranteeViolations('async')
    expect(v.readYourWrites).toHaveLength(8)
    expect(v.readYourWrites[0]).toEqual({ step: 2, returned: 100, acknowledged: 120 })
    expect(v.monotonic).toEqual([{ step: 12, returned: 160, before: 175 }])
    expect(reads.find((r) => r.step === 11)).toMatchObject({ replica: 'r1', returned: 175 })
    expect(reads.find((r) => r.step === 12)).toMatchObject({ replica: 'r2', returned: 160 })
  })

  test('sync: neither guarantee is ever broken, at the cost of 44 steps against 20', () => {
    expect(guaranteeViolations('sync')).toEqual({ readYourWrites: [], monotonic: [] })
    expect([totalStepsFor('async'), totalStepsFor('sync')]).toEqual([20, 44])
  })
})

test.describe('split-brain logic', () => {
  test('no protection: two writers, the sides diverge, one confirmed write is lost', () => {
    const f = splitBrainFrames('unfenced')
    expect(f).toHaveLength(SPLIT_STEPS + 1)
    expect(f.map((x) => x.writers)).toEqual([1, 1, 2, 2, 2, 1])
    expect(f.map((x) => x.partitioned)).toEqual([false, true, true, true, true, false])
    // after both deposits: P holds 150, the other side 120
    expect([valueOf(f[4], 'P'), valueOf(f[4], 'R1'), valueOf(f[4], 'R2')]).toEqual([150, 120, 120])
    // after the heal everyone agrees on the new primary's history
    expect(lastOf(f).nodes.map((n) => n.value)).toEqual([120, 120, 120])
    expect(lastOf(f)).toMatchObject({ acknowledged: 2, refused: 0, lost: 1 })
    expect(lastOf(f).nodes.map((n) => n.role)).toEqual(['replica', 'primary', 'replica'])
  })

  test('majority required: never two writers, one refusal, nothing lost', () => {
    const f = splitBrainFrames('majority')
    expect(Math.max(...f.map((x) => x.writers))).toBe(1)
    expect(f[2].nodes.find((n) => n.id === 'P')!.role).toBe('read-only')
    for (const frame of f) expect(valueOf(frame, 'P')).toBeLessThanOrEqual(START_BALANCE + SPLIT_DEPOSITS.B)
    expect(valueOf(f[3], 'P')).toBe(START_BALANCE) // the refused deposit changed nothing
    expect(lastOf(f)).toMatchObject({ acknowledged: 1, refused: 1, lost: 0 })
    expect(lastOf(f).nodes.map((n) => n.value)).toEqual([120, 120, 120])
  })

  test('accounting: every confirmed write is either in the final state or counted as lost', () => {
    for (const mode of ['unfenced', 'majority']) {
      const end = lastOf(splitBrainFrames(mode))
      const kept = (valueOf(end, 'R1') - START_BALANCE) / SPLIT_DEPOSITS.B // only B's deposit survives
      expect(kept + end.lost).toBe(end.acknowledged)
    }
  })

  test('a majority of 3 is 2, so only the replicas can promote', () => {
    const reach = { P: 1, R1: 2, R2: 2 }
    const majority = Math.floor(3 / 2) + 1
    expect(majority).toBe(2)
    expect(Object.entries(reach).filter(([, n]) => n >= majority).map(([id]) => id)).toEqual(['R1', 'R2'])
  })
})

test.describe('split-brain figure', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/replication/')
  })

  test('no protection ends with a lost write; majority ends with a refusal', async ({ page }) => {
    const fig = page.locator('figure').nth(1)
    const step = fig.getByRole('button', { name: 'Step', exact: true })
    for (let i = 0; i < 4; i += 1) await step.click()
    await expect(fig.locator('g[data-node="P"]')).toHaveAttribute('data-value', '150')
    await expect(fig.locator('g[data-node="R1"]')).toHaveAttribute('data-value', '120')
    await expect(fig.locator('g[data-role="primary"]')).toHaveCount(2)
    await step.click()
    await expect(fig).toContainText('its deposit of 50 is discarded')
    await expect(fig.locator('g[data-node="P"]')).toHaveAttribute('data-value', '120')

    await fig.getByRole('button', { name: 'Majority required' }).click()
    for (let i = 0; i < 3; i += 1) await step.click()
    await expect(fig).toContainText('P refuses it')
    await expect(fig.locator('g[data-role="primary"]')).toHaveCount(1)
    for (let i = 0; i < 2; i += 1) await step.click()
    await expect(fig).toContainText('No confirmed write was lost; one write was refused.')
  })
})
