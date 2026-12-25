import { test, expect, type Page } from '@playwright/test'
import {
  RUNS, SERVER_IDS, atLeastAsUpToDate, campaign, crash, framesOf, heal, initialCluster, leadersOf, logsMatch,
  lostWrites, majorityOf, restart, sendRound, split, toleratedBy, write,
} from '../app/components/consensusData'
import { clickTimes, expectTopicLinks, openFigure, readoutValue } from './util'

type Entry = { term: number; value: string }
type Cluster = ReturnType<typeof initialCluster>

const framesFor = (id: string) => framesOf(RUNS.find((r) => r.id === id)!)
const logOf = (c: Cluster, id: string) => (c.servers[id].log as Entry[]).map((e) => e.value)
const withLeader = () => campaign(initialCluster(), 'S1').cluster

test.describe('Raft rules', () => {
  test('majorities: 3, 4 and 5 servers need 2, 3 and 3 and survive 1, 1 and 2 failures; 7 need 4', () => {
    expect([3, 4, 5, 7].map(majorityOf)).toEqual([2, 3, 3, 4])
    expect([3, 4, 5].map(toleratedBy)).toEqual([1, 1, 2])
  })

  test('the later last term wins, then the longer log', () => {
    const log = (...terms: number[]) => terms.map((term) => ({ term, value: 'v' }))
    expect(atLeastAsUpToDate(log(1, 2), log(1, 1, 1))).toBe(true)
    expect(atLeastAsUpToDate(log(1, 1, 1), log(1, 2))).toBe(false)
    expect(atLeastAsUpToDate(log(1), log(1, 1))).toBe(false)
    expect(atLeastAsUpToDate(log(1, 1), log(1, 1))).toBe(true)
  })

  test('a server votes once per term, so a second candidate in that term is refused', () => {
    // S1 and S2 win nothing alone; S3 then stands in the same term as S1's side after the heal
    let c = split(initialCluster(), ['S1', 'S2']).cluster
    c = campaign(c, 'S1').cluster
    c = heal(c).cluster
    const { result } = campaign(c, 'S3')
    expect(result.term).toBe(1)
    expect(result.answers).toEqual({ S3: 'yes', S1: 'already voted', S2: 'already voted', S4: 'yes', S5: 'yes' })
  })

  test('a leader does not commit an entry from an earlier term by counting copies', () => {
    let c = write(withLeader(), 'S1', 'x=1', ['S2']).cluster // 2 of 5, not committed
    c = crash(c, ['S1']).cluster
    c = campaign(c, 'S2').cluster
    c = sendRound(c, 'S2').cluster // now on 4 servers that are up, plus S1's own copy
    expect(SERVER_IDS.filter((id) => logOf(c, id).includes('x=1'))).toHaveLength(5)
    expect([c.servers.S2.commit, c.confirmed]).toEqual([0, []])
    c = write(c, 'S2', 'x=2').cluster
    expect([c.servers.S2.commit, c.confirmed]).toEqual([2, ['x=1', 'x=2']])
  })

  test('random crashes, splits, elections and writes never lose a confirmed write or give a term two leaders', () => {
    let seed = 7
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return Math.floor((seed / 2147483648) * n)
    }
    // plain comparisons, asserted once at the end: an expect() per step takes minutes
    const broken: string[] = []
    let confirmed = 0
    for (let trial = 0; trial < 300; trial += 1) {
      let c = initialCluster()
      const leaderOfTerm: Record<number, string> = {}
      for (let i = 0; i < 40; i += 1) {
        const id = SERVER_IDS[rand(5)]
        const up = c.servers[id].up
        const isLeader = leadersOf(c).includes(id)
        const act = rand(8)
        const some = SERVER_IDS.filter(() => rand(2) === 0)
        if (act === 0 && up) c = crash(c, [id]).cluster
        else if (act <= 2 && !up) c = restart(c, id).cluster
        else if (act === 3) c = c.side ? heal(c).cluster : split(c, SERVER_IDS.slice(0, 1 + rand(4))).cluster
        else if (act === 4 && up && !isLeader) {
          const r = campaign(c, id)
          c = r.cluster
          if (r.result.won) {
            if (leaderOfTerm[r.result.term]) broken.push(`trial ${trial} step ${i}: two leaders in term ${r.result.term}`)
            leaderOfTerm[r.result.term] = id
            const held = logOf(c, id)
            if (!c.confirmed.every((v: string) => held.includes(v))) broken.push(`trial ${trial} step ${i}: ${id} leads without a confirmed write`)
          }
        } else if (isLeader) c = act === 5 ? sendRound(c, id, some).cluster : write(c, id, `t${trial}w${i}`, some).cluster
        if (lostWrites(c).length) broken.push(`trial ${trial} step ${i}: lost ${lostWrites(c)}`)
        // what two servers know to be committed never disagrees: one list starts with the other
        const known = SERVER_IDS.map((s) => logOf(c, s).slice(0, c.servers[s].commit)).sort((a, b) => b.length - a.length)
        if (!known.every((k) => k.every((v, n) => v === known[0][n]))) broken.push(`trial ${trial} step ${i}: committed entries disagree`)
      }
      confirmed += c.confirmed.length
    }
    expect(broken).toEqual([])
    expect(confirmed).toBeGreaterThan(300) // the runs did confirm writes, so the check means something
  })
})

test('the lost count is not stuck at zero: it rises when a confirmed write leaves the majority', () => {
  const c = structuredClone(framesFor('crash')[4].cluster)
  expect(lostWrites(c)).toEqual([])
  c.servers.S2.log.pop()
  expect(lostWrites(c)).toEqual(['x=2'])
})

test.describe('the numbers on the page', () => {
  test('leader crashes: S5 gets 2 of 5, S2 gets 4 of 5 in term 3, nothing is lost', () => {
    const f = framesFor('crash')
    expect(f[3].result).toMatchObject({ value: 'x=2', copies: 3, confirmed: true })
    expect(SERVER_IDS.filter((id) => logOf(f[3].cluster, id).includes('x=2'))).toEqual(['S1', 'S2', 'S3'])
    expect(f[5].result).toMatchObject({ id: 'S5', term: 2, votes: 2, won: false })
    expect(f[5].result.answers).toEqual({ S5: 'yes', S2: 'newer log', S3: 'newer log', S4: 'yes' })
    expect(f[6].result).toMatchObject({ id: 'S2', term: 3, votes: 4, won: true })
    expect(f[6].cluster.servers.S2.commit).toBe(1) // x=2 is not counted yet
    expect(f[7].cluster.servers.S2.commit).toBe(3) // x=3 commits, and x=2 with it
    const end = f.at(-1)!.cluster
    for (const id of SERVER_IDS) expect(logOf(end, id)).toEqual(['x=1', 'x=2', 'x=3'])
    expect(end.confirmed).toEqual(['x=1', 'x=2', 'x=3'])
  })

  test('network splits: two leaders, only the larger side confirms, x=2 is dropped', () => {
    const f = framesFor('split')
    expect(f[2].result).toMatchObject({ value: 'x=2', copies: 2, confirmed: false })
    expect(f[3].result).toMatchObject({ id: 'S3', term: 2, votes: 3, won: true })
    expect(leadersOf(f[3].cluster)).toEqual(['S1', 'S3'])
    expect(f[4].result).toMatchObject({ value: 'x=3', copies: 3, confirmed: true })
    expect(f[6].result).toMatchObject({ steppedDown: true, refusedBy: ['S3', 'S4', 'S5'] })
    expect(f[7].result.dropped).toEqual({ S1: ['x=2'], S2: ['x=2'] })
    const end = f.at(-1)!.cluster
    expect(end.confirmed).toEqual(['x=1', 'x=3'])
    expect(end.waiting).toEqual(['x=2'])
    expect(logsMatch(end)).toBe(true)
  })

  test('too few servers: 3 of 5 confirm, 2 of 5 wait, and the write goes through when S3 returns', () => {
    const f = framesFor('few')
    expect(f[2].result).toMatchObject({ value: 'x=2', copies: 3, confirmed: true })
    expect(f[4].result).toMatchObject({ value: 'x=3', copies: 2, confirmed: false })
    expect(f[4].cluster.confirmed).toEqual(['x=1', 'x=2'])
    expect(f[6].result.copies).toBe(3)
    // S4 and S5 are still down with older logs, so the note must not speak of every log.
    expect(f[6].note).toContain('The logs of all the running servers now match.')
    expect(framesFor('crash').at(-1)!.note).toContain('Every log now matches.')
    expect(f[6].cluster.confirmed).toEqual(['x=1', 'x=2', 'x=3'])
  })

  test('no frame of any run loses a confirmed write', () => {
    for (const run of RUNS) for (const f of framesOf(run)) expect(lostWrites(f.cluster)).toEqual([])
  })
})

const open = (page: Page) => openFigure(page, '/topics/consensus/')

test.describe('consensus figure', () => {
  test('leader crashes: the refusals and the recovery are drawn', async ({ page }) => {
    const { fig, step } = await open(page)
    await clickTimes(step, 5)
    await expect(fig.locator('[data-answer="newer log"]')).toHaveCount(2)
    await expect(fig.locator('g[data-server="S1"]')).toHaveAttribute('data-role', 'crashed')
    await step.click()
    await expect(readoutValue(page, 'leader')).toHaveText('S2')
    await clickTimes(step, 3)
    await expect(step).toBeDisabled()
    // A finished Step button looks as finished as Play does.
    const play = await fig.getByRole('button', { name: 'Play' }).evaluate((el) => getComputedStyle(el).backgroundColor)
    await expect(step).toHaveCSS('background-color', play)
    await expect(fig.locator('g[data-entry="x=3"][data-known="true"]')).toHaveCount(5)
    await expect(readoutValue(page, 'confirmed writes lost')).toHaveText('0')
    await fig.getByRole('button', { name: 'Back' }).click()
    await expect(fig.locator('g[data-server="S1"]')).toHaveAttribute('data-term', '1')
  })

  test('switching runs starts the new run from its beginning', async ({ page }) => {
    const { fig, step } = await open(page)
    await clickTimes(step, 4)
    await fig.getByRole('button', { name: 'Network splits' }).click()
    await expect(fig).toContainText('S1 leads in term 1, and all five servers hold x=1.')
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'leader')).toHaveText('S1, S3')
    await expect(readoutValue(page, 'sent, not confirmed')).toHaveText('x=2')
    await expect(fig.locator('[data-split]')).toHaveCount(1)
    await step.click()
    await expect(fig.locator('[data-split]')).toHaveCount(0)
    await fig.getByRole('button', { name: 'Too few servers' }).click()
    await clickTimes(step, 4)
    await expect(fig.locator('g[data-role="crashed"]')).toHaveCount(3)
    await expect(readoutValue(page, 'confirmed to a client')).toHaveText('x=1, x=2')
  })

  test('on a 375 px phone the page fits and the whole drawing shows without scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const { fig } = await open(page)
    const hidden = await fig.locator('svg').first().evaluate((el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth)
    expect(hidden).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  })

  test('links both ways with Replication and CAP Theorem', async ({ page }) => {
    await expectTopicLinks(page, 'consensus', ['replication', 'cap-theorem'], ['replication', 'cap-theorem'])
  })
})
