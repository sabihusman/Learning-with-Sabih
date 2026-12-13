import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import { LAST_STEP, LEVELS, SCRIPT, latestCommitted, run, visibleVersion } from '../app/components/mvccData'

// Pure-logic checks for the "one row, several versions" figure (item 56), then figure
// checks.

test.describe('mvcc logic', () => {
  test('visibility: the newest version committed at or before the snapshot', () => {
    const versions = [
      { id: 1, value: 100, createdBy: 'x', committedAt: 0 },
      { id: 2, value: 150, createdBy: 'T2', committedAt: 5 },
      { id: 3, value: 170, createdBy: 'T3', committedAt: null },
    ]
    expect([0, 4, 5, 9].map((at) => visibleVersion(versions, at).id)).toEqual([1, 1, 2, 2])
    expect(latestCommitted(versions).id).toBe(2)
  })

  test('Read Committed reads 100, 100, 150 and its update succeeds with 160', () => {
    const end = run('rc')
    expect(end.reads.map((r) => r.value)).toEqual([100, 100, 150])
    expect(end.outcome).toEqual({ ok: true, value: 160 })
    expect(end.versions.map((v) => `${v.value} by ${v.createdBy}`)).toEqual(['100 by an earlier transaction', '150 by T2', '160 by T1'])
  })

  test('Repeatable Read reads 100 three times and its update is refused', () => {
    const end = run('rr')
    expect(end.reads.map((r) => r.value)).toEqual([100, 100, 100])
    expect(end.outcome).toEqual({ ok: false })
    // T2's version exists and is committed the whole time: T1 just does not see it
    expect(end.versions.map((v) => v.value)).toEqual([100, 150])
    expect(end.versions[1].committedAt).not.toBeNull()
  })

  test('the levels differ only in when the snapshot is taken', () => {
    const snapshots = (level: string) => Array.from({ length: LAST_STEP + 1 }, (_, s) => run(level, s).snapshotAt)
    expect(snapshots('rc')).toEqual([null, null, 2, 2, 4, 4, 6, 7])
    expect(snapshots('rr')).toEqual([null, null, 2, 2, 2, 2, 2, 2])
    // the two runs are identical until T2 has committed and T1 reads again
    for (let s = 0; s <= 5; s += 1) expect(run('rc', s).reads).toEqual(run('rr', s).reads)
  })

  test('an uncommitted version is never read by the other transaction', () => {
    for (const level of LEVELS) {
      for (let s = 0; s <= LAST_STEP; s += 1) {
        const state = run(level.id, s)
        const uncommittedByT2 = state.versions.filter((v) => v.committedAt === null && v.createdBy === 'T2').map((v) => v.id)
        for (const read of state.reads.filter((r) => r.step === s)) expect(uncommittedByT2).not.toContain(read.versionId)
      }
    }
    expect(SCRIPT).toHaveLength(7)
  })
})

test.describe('mvcc figure', () => {
  test('both levels, stepped to the end', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/isolation-levels/', 1)
    await clickTimes(step, 6)
    await expect(readoutValue(page, 'T1 has read')).toHaveText('100, 100, 150')
    await expect(readoutValue(page, "T1's snapshot taken at")).toHaveText('step 6')
    await step.click()
    await expect(readoutValue(page, "T1's own update")).toHaveText('succeeds: writes 160')
    await expect(fig.locator('[data-version]')).toHaveCount(3)

    await fig.getByRole('button', { name: 'Repeatable Read', exact: true }).click()
    await expect(readoutValue(page, 'T1 has read')).toHaveText('100, 100, 100')
    await expect(readoutValue(page, "T1's snapshot taken at")).toHaveText('step 2')
    await expect(readoutValue(page, "T1's own update")).toHaveText('refused: serialization error')
    await expect(fig.locator('[data-version]')).toHaveCount(2)
    await expect(fig.locator('[data-version="1"]')).toHaveAttribute('data-seen', 'yes')
    await fig.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(readoutValue(page, "T1's own update")).toHaveText('not reached yet')
  })
})
