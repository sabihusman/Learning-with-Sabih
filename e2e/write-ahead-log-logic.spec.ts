import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { MODES, ROWS, START, expectedBalances, framesOf, noteFor, recoveryFrames, runFrames } from '../app/components/walData'
import { clickTimes, expectTopicLinks, openFigure, readoutValue } from './util'

type Pages = Record<string, { value: number; lsn: number }>
type Mode = (typeof MODES)[number]
type Event = { kind: string; tx?: string; row?: string; to?: number }
type Done = { memory: Pages; replayed: number; undone: number; right: number; confirmed: string[] }

const mode = (id: string): Mode => MODES.find((m) => m.id === id)!
const valuesOf = (pages: Pages) => ROWS.map((row) => pages[row].value)
const steps = (m: Mode) => runFrames(m.events, m.log).length
const crash = (m: Mode, at: number) => framesOf(m, at).at(-1) as unknown as Done
const end = (id: string) => crash(mode(id), steps(mode(id)) - 1)
const everyStep = (m: Mode) => Array.from({ length: steps(m) }, (_, at) => at)

// Small seeded generator, so a failure can be repeated.
function numbers(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 48271) % 2147483647
    return s % n
  }
}

// A random run that keeps both log rules: the log goes to disk before a page does,
// and one open transaction at a time owns a row.
function randomEvents(seed: number): Event[] {
  const pick = numbers(seed)
  const owner = new Map<string, string>()
  const events: Event[] = []
  let made = 0
  for (let i = 0; i < 25; i += 1) {
    const row = ROWS[pick(ROWS.length)]
    const action = pick(6)
    if (action < 2) {
      if (!owner.has(row)) {
        made += 1
        owner.set(row, `T${made}`)
      }
      events.push({ kind: 'set', tx: owner.get(row), row, to: pick(1000) })
    } else if (action === 2 && owner.has(row)) {
      events.push({ kind: 'commit', tx: owner.get(row) })
      owner.delete(row)
    } else if (action === 3) events.push({ kind: 'flush' }, { kind: 'page', row })
    else if (action === 4) events.push({ kind: 'flush' })
    else if (action === 5) events.push({ kind: 'flush' }, ...ROWS.map((r) => ({ kind: 'page', row: r })), { kind: 'checkpoint' })
  }
  return events
}

const wrongCrashes = (events: Event[], log: boolean) =>
  runFrames(events, log).filter((s) => {
    const after = recoveryFrames(s.disk).at(-1)!.memory as unknown as Pages
    const expected = expectedBalances(events, s.confirmed) as Record<string, number>
    return ROWS.some((row) => after[row].value !== expected[row])
  }).length

test.describe('a crash at every step', () => {
  for (const id of ['log', 'checkpoint']) {
    test(`${id}: every confirmed commit survives and no uncommitted change does`, () => {
      for (const at of everyStep(mode(id))) {
        const { memory, confirmed, right } = crash(mode(id), at)
        const [ada, ben, cal] = valuesOf(memory)
        const wantedAda = confirmed.includes('T3') ? 95 : confirmed.includes('T1') ? 70 : START.Ada
        expect([ada, ben, cal], `crash at step ${at}`).toEqual([wantedAda, confirmed.includes('T1') ? 80 : START.Ben, START.Cal])
        expect(right).toBe(3)
      }
    })
  }

  test('with the log off, a crash after a confirmed commit loses it', () => {
    const m = mode('none')
    for (const at of everyStep(m)) {
      const { confirmed, right } = crash(m, at)
      if (confirmed.length > 0) expect(right, `crash at step ${at}`).toBeLessThan(3)
      else expect(right).toBe(3)
    }
  })

  test('300 random runs also survive a crash at every step, and fail with the log off', () => {
    const seeds = Array.from({ length: 300 }, (_, i) => i + 1)
    expect(seeds.filter((seed) => wrongCrashes(randomEvents(seed), true) > 0)).toEqual([])
    expect(seeds.filter((seed) => wrongCrashes(randomEvents(seed), false) > 0).length).toBeGreaterThan(200)
  })

  test('writing a row to the table before its log record breaks recovery', () => {
    const change = { kind: 'set', tx: 'T1', row: 'Ada', to: 1 }
    expect(wrongCrashes([change, { kind: 'flush' }, { kind: 'page', row: 'Ada' }], true)).toBe(0)
    expect(wrongCrashes([change, { kind: 'page', row: 'Ada' }, { kind: 'flush' }], true)).toBe(1)
  })
})

test.describe('the runs', () => {
  test('a changed row reaches the table only after its log record is on disk', () => {
    for (const id of ['log', 'checkpoint']) {
      for (const f of runFrames(mode(id).events, true)) {
        for (const row of ROWS) expect((f.disk.table as Pages)[row].lsn).toBeLessThanOrEqual(f.disk.log.length)
      }
    }
  })

  test('a commit is confirmed only when its record is on disk', () => {
    for (const f of runFrames(mode('log').events, true)) {
      const onDisk = (f.disk.log as { kind: string; tx: string }[]).filter((r) => r.kind === 'commit').map((r) => r.tx)
      expect(f.confirmed).toEqual(onDisk)
    }
  })

  test('a checkpoint shortens the replay', () => {
    expect([end('log').replayed, end('log').undone]).toEqual([6, 1])
    expect([end('checkpoint').replayed, end('checkpoint').undone]).toEqual([2, 1])
  })

  test('the numbers in the article and the assessment come from the runs', () => {
    expect(valuesOf(crash(mode('log'), 3).memory)).toEqual([100, 50, 80])
    const confirmed = crash(mode('log'), 4)
    expect([valuesOf(confirmed.memory), confirmed.replayed]).toEqual([[70, 80, 80], 3])
    expect(valuesOf(runFrames(mode('log').events, true)[4].disk.table as Pages)).toEqual([100, 50, 80])
    const lost = crash(mode('none'), 3)
    expect([valuesOf(lost.memory), lost.right]).toEqual([[100, 50, 80], 1])
    expect([valuesOf(end('none').memory), end('none').right]).toEqual([[100, 50, 20], 0])
    const skipped = framesOf(mode('log'), 10).at(-1) as unknown as { marks: Record<number, string> }
    expect(Object.keys(skipped.marks)).toHaveLength(6)
    expect(framesOf(mode('log'), 10).filter((f) => 'record' in f && f.record?.lsn === 4).map((f) => ('marks' in f ? f.marks : {}))).toMatchObject([{ 4: 'already in the table' }, { 4: 'undone' }])

    const page = readFileSync('app/topics/write-ahead-log/page.mdx', 'utf8')
    for (const s of ['Ada has 100 and Ben has 50', 'has three records', 'Ada 70 and Ben 80', 'Only 1 of 3', 'skips record 4', 'from 20 back to 80', 'reads 6 records and undoes 1 change', '0 of 3 right', 'reads 2 records instead of 6']) expect(page).toContain(s)
    const quiz = readFileSync('content/assessments/write-ahead-log.json', 'utf8')
    for (const s of ['Ada 100 and Ben 50', 'Ada 70 and Ben 80', 'from 80 to 20', 'reads 2 records instead of 6']) expect(quiz).toContain(s)
  })

  test('every frame of every crash has a note', () => {
    for (const m of MODES) {
      for (const at of everyStep(m)) {
        const frames = framesOf(m, at)
        frames.forEach((_, i) => expect(noteFor(frames, i, m.log)).not.toMatch(/undefined|null/))
      }
    }
  })
})

const open = (page: Page) => openFigure(page, '/topics/write-ahead-log/')
const crashButton = (page: Page) => page.locator('figure').getByRole('button', { name: 'Crash' })

test.describe('write-ahead log figure', () => {
  test('a crash right before the commit record is on disk, and right after', async ({ page }) => {
    const { fig, step } = await open(page)
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'confirmed commits')).toHaveText('0')
    await crashButton(page).click()
    await expect(crashButton(page)).toBeDisabled()
    await expect(fig.getByText('empty: the power failed')).toBeVisible()
    await clickTimes(step, 2)
    await expect(step).toBeDisabled()
    await expect(fig.getByTestId('memory')).toHaveText(/Ada 100.*Ben 50.*Cal 80/)
    await expect(readoutValue(page, 'balances right after the crash')).toHaveText('3 of 3')

    await clickTimes(fig.getByRole('button', { name: 'Back' }), 3)
    await expect(crashButton(page)).toBeEnabled()
    await step.click()
    await expect(readoutValue(page, 'confirmed commits')).toHaveText('1')
    await crashButton(page).click()
    await clickTimes(step, 5)
    await expect(step).toBeDisabled()
    await expect(fig.getByTestId('memory')).toHaveText(/Ada 70.*Ben 80.*Cal 80/)
    await expect(readoutValue(page, 'records replayed')).toHaveText('3')
    await expect(readoutValue(page, 'balances right after the crash')).toHaveText('3 of 3')
  })

  test('the same crash with the log off loses the confirmed transfer', async ({ page }) => {
    const { fig, step } = await open(page)
    await step.click()
    await fig.getByRole('button', { name: 'Log off' }).click()
    await expect(readoutValue(page, 'confirmed commits')).toHaveText('0')
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'confirmed commits')).toHaveText('1')
    await crashButton(page).click()
    await clickTimes(step, 2)
    await expect(fig.getByText('✗ should be 70')).toBeVisible()
    await expect(readoutValue(page, 'balances right after the crash')).toHaveText('1 of 3')
  })

  test('on a 375 px phone nothing runs off the page at the end of the longest run', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const { fig, step } = await open(page)
    await fig.getByRole('button', { name: 'Log and checkpoint' }).click()
    await clickTimes(step, 13)
    await expect(step).toBeDisabled()
    await crashButton(page).click()
    await clickTimes(step, 5)
    await expect(readoutValue(page, 'records replayed')).toHaveText('2')
    await expect(readoutValue(page, 'changes undone')).toHaveText('1')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  })

  test('links both ways with its related topics', async ({ page }) => {
    const related = ['atomicity', 'concurrency', 'isolation-levels', 'replication']
    await expectTopicLinks(page, 'write-ahead-log', related, related)
  })
})
