import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { MAX_COMMITS, RUNS, choicesFor, filesOnHead, framesOf, headId, isAncestor, layout, linesOf, mergeFiles, nameOf, reachable, run, startState } from '../app/components/gitGraphData'
import { sha1 } from '../app/components/gitObjectId'
import { clickTimes, expectTopicLinks, openFigure, readoutValue } from './util'

type State = ReturnType<typeof startState>
type Command = { do: string; name?: string }

const ofRun = (id: string) => framesOf(RUNS.find((r) => r.id === id)!.commands) as State[]
const lastOf = (id: string) => ofRun(id).at(-1)!
const names = (s: State) => s.commits.map((c: { name: string }) => c.name)
const tipOf = (s: State, branch: string) => nameOf(s, (s.branches as Record<string, string>)[branch])
const parentsOf = (s: State, name: string) => s.commits.find((c: { name: string }) => c.name === name).parents.map((p: string) => nameOf(s, p))
const history = (s: State) => {
  const seen = reachable(s, [headId(s)])
  return s.commits.filter((c: { id: string }) => seen.has(c.id)).map((c: { name: string }) => c.name)
}
const commits = (n: number): Command[] => Array.from({ length: n }, () => ({ do: 'commit' }))

// A run of random commands, the ones a reader can choose. Commands that would do nothing are rare.
function randomRun(seed: number): State[] {
  let s = (seed * 7919 + 104729) % 2147483647
  const pick = (n: number) => {
    s = (s * 48271) % 2147483647
    return s % n
  }
  for (let i = 0; i < 5; i += 1) pick(2) // the first numbers of nearby seeds are alike
  const frames = [startState()]
  for (let i = 0; i < 16; i += 1) {
    const state = frames.at(-1)!
    const open = choicesFor(state).filter((c) => !c.full)
    const useful = open.filter((c) => !run(state, c.command).note.startsWith('Nothing'))
    const from = pick(6) === 0 || useful.length === 0 ? open : useful
    frames.push(run(state, from[pick(from.length)].command) as State)
  }
  return frames
}

const RANDOM = Array.from({ length: 300 }, (_, i) => randomRun(i + 1))
const everyStep = (check: (before: State, after: State) => boolean) => RANDOM.flatMap((frames) => frames.slice(1).filter((after, i) => !check(frames[i], after)))

// Recorded from git 2.55 running the same commands on the same files, with the same author and dates.
const FROM_GIT: Record<string, string> = {
  A: '5cb2f55432ad976b6b5c71355b145efc19cc8da3',
  B: 'b178c1b9db407023b7e1805ddd4fde2ee03e0db2',
  C: 'a70d82790417fe85e7c9cb994ef54b44c1dd9ffa',
  D: '496b87026b8c4ebc27df1bdfacdf0fb7a67adce7',
  E: '6115b02b353f96f8be336ae47f0b4a8d68fda594',
  M: 'be77823d9ff3415baec4f6ab7ea45adef3e24cf1',
  "C'": '00251a058549286477f26c2eb7f79a457c1db4e9',
  "D'": 'e9895952e605aac5908ea0e8a8c6765e49d08ac1',
}

test.describe('the ids', () => {
  test('sha1 gives the published test values', () => {
    const of = (text: string) => sha1(new TextEncoder().encode(text))
    expect(of('abc')).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
    expect(of('')).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709')
    expect(of('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('84983e441c3bd26ebaae4aa1f95129e5e54670f1')
  })

  test('every commit in the three runs has the id that real Git gives it', () => {
    for (const id of ['forward', 'merge', 'rebase']) {
      for (const c of lastOf(id).commits) expect(c.id, `${id}: ${c.name}`).toBe(FROM_GIT[c.name])
    }
  })
})

test.describe('the graph', () => {
  test('the random runs do merge and rebase', () => {
    const notes = RANDOM.flat().map((s) => s.note)
    for (const start of ['Both branches', 'Git copied', 'Nothing']) expect(notes.filter((n) => n.startsWith(start)).length, start).toBeGreaterThan(50)
  })

  test('no commit can reach itself, and every parent is older than its child', () => {
    const wrong = RANDOM.map((f) => f.at(-1)!).flatMap((s) =>
      s.commits.filter((c: { id: string; parents: string[] }, i: number) => {
        const older = new Set(s.commits.slice(0, i).map((o: { id: string }) => o.id))
        return reachable(s, c.parents).has(c.id) || c.parents.some((p) => !older.has(p))
      }),
    )
    expect(wrong).toEqual([])
  })

  test('no command changes or removes an existing commit, and a merge adds one at most', () => {
    expect(everyStep((a, b) => JSON.stringify(b.commits.slice(0, a.commits.length)) === JSON.stringify(a.commits))).toEqual([])
    const isMerge = (s: State) => (s.command as Command | null)?.do === 'merge'
    expect(everyStep((a, b) => !isMerge(b) || b.commits.length - a.commits.length <= 1)).toEqual([])
  })

  test('only the current branch moves, and a merge keeps everything it had', () => {
    const other = (s: State, head: string) => JSON.stringify(Object.entries(s.branches).filter(([name]) => name !== head))
    const isBranch = (s: State) => (s.command as Command | null)?.do === 'branch'
    expect(everyStep((a, b) => isBranch(b) || other(a, b.head) === other(b, b.head))).toEqual([])
    const merged = (a: State, b: State) => isAncestor(b, headId(a), headId(b)) && Object.values(a.branches).every((id) => isAncestor(b, id, headId(b)))
    expect(everyStep((a, b) => (b.command as Command | null)?.do !== 'merge' || merged(a, b))).toEqual([])
  })

  test('merge and rebase of the same work end with the same files', () => {
    for (let mine = 1; mine <= 6; mine += 1) {
      for (let theirs = 1; theirs <= 6; theirs += 1) {
        const work = [{ do: 'branch', name: 'feature' }, ...commits(mine), { do: 'switch', name: 'main' }, ...commits(theirs)]
        const merged = framesOf([...work, { do: 'merge', name: 'feature' }]).at(-1) as State
        const rebased = framesOf([...work, { do: 'switch', name: 'feature' }, { do: 'rebase', name: 'main' }, { do: 'switch', name: 'main' }, { do: 'merge', name: 'feature' }]).at(-1) as State
        expect(filesOnHead(rebased)).toEqual(filesOnHead(merged))
        expect(headId(rebased)).not.toBe(headId(merged))
        expect([merged.commits.length, rebased.commits.length]).toEqual([3 + mine + theirs, 2 + 2 * mine + theirs])
      }
    }
  })

  test('two changes to the same file are refused, not guessed', () => {
    expect(() => mergeFiles({ a: '1' }, { a: '2' }, { a: '3' })).toThrow('conflict in a')
    expect(mergeFiles({ a: '1' }, { a: '2' }, { a: '1', b: '4' })).toEqual({ a: '2', b: '4' })
  })

  test('no arrow is drawn through a commit that is not its own', () => {
    const wrong = RANDOM.flat().flatMap((s) => {
      const { rows, edges } = layout(s)
      return edges.filter((e) => rows.some((r: { row: number; lane: number }) => r.lane === e.via && r.row > e.parent.row && r.row < e.child.row))
    })
    expect(wrong).toEqual([])
  })
})

test.describe('the numbers in the article and the assessment', () => {
  test('fast-forward: only the name main moves', () => {
    const s = lastOf('forward')
    expect([names(s).join(' '), tipOf(s, 'main'), tipOf(ofRun('forward').at(-2)!, 'main')]).toEqual(['A B C D', 'D', 'B'])
  })

  test('merge: one new commit with the parents E and D', () => {
    expect(names(ofRun('merge').at(-2)!)).toHaveLength(5)
    expect(names(lastOf('merge')).join(' ')).toBe('A B C D E M')
    expect(parentsOf(lastOf('merge'), 'M')).toEqual(['E', 'D'])
  })

  test('rebase: C and D are copied onto E, and the old ones are left behind', () => {
    const s = lastOf('rebase')
    expect(history(s).join(', ')).toBe("A, B, E, C', D'")
    expect([parentsOf(s, "C'"), parentsOf(s, "D'")]).toEqual([['E'], ["C'"]])
    expect(Object.keys(s.left).map((id) => nameOf(s, id))).toEqual(['C', 'D'])
    expect(filesOnHead(s)).toEqual(filesOnHead(lastOf('merge')))
    expect(Object.values(filesOnHead(s) as Record<string, string>).map(linesOf)).toEqual([['Soup', 'Salad', 'Bread'], ['Mon 9-5', 'Tue 9-5']])
  })

  test('merging work that was built on the old commits brings the same changes in twice', () => {
    const before = [{ do: 'branch', name: 'feature' }, ...commits(2), { do: 'branch', name: 'friend' }, ...commits(1), { do: 'switch', name: 'main' }, ...commits(1)]
    const s = framesOf([...before, { do: 'switch', name: 'feature' }, { do: 'rebase', name: 'main' }, { do: 'merge', name: 'friend' }]).at(-1) as State
    for (const name of ['C', 'D', "C'", "D'"]) expect(history(s)).toContain(name)
  })

  test('the page and the questions quote them', () => {
    const page = readFileSync('app/topics/git-commits-and-branches/page.mdx', 'utf8')
    const short = (name: string) => FROM_GIT[name].slice(0, 7)
    for (const text of ['from B to D, and the project still has 4 commits', 'has two parents, E and D', 'None of the 5 earlier commits', `C is \`${short('C')}\` and C' is \`${short("C'")}\``, "A, B, E, C', D'", 'Soup, Salad and Bread']) expect(page).toContain(text)
    const quiz = readFileSync('content/assessments/git-commits-and-branches.json', 'utf8')
    for (const text of ['moves main from B to D and makes no commit', 'Its parent is E and not B']) expect(quiz).toContain(text)
  })
})

const open = (page: Page) => openFigure(page, '/topics/git-commits-and-branches/')
const row = (page: Page, name: string) => page.locator(`figure li[data-commit="${name}"]`)

test.describe('git figure', () => {
  test('a fast-forward moves main and makes no commit', async ({ page }) => {
    const { fig, step } = await open(page)
    await clickTimes(step, 5)
    await expect(step).toBeDisabled()
    await expect(fig.getByTestId('command')).toHaveText('$ git merge feature')
    await expect(readoutValue(page, 'new commits')).toHaveText('none')
    await expect(readoutValue(page, 'names moved')).toHaveText('main: B → D')
    await expect(row(page, 'D')).toContainText(/feature.*main|main.*feature/)
    await fig.getByRole('button', { name: 'Back' }).click()
    await expect(row(page, 'B')).toContainText('main')
  })

  test('merge and rebase show the same files and different commits', async ({ page }) => {
    const { fig, step } = await open(page)
    await fig.getByRole('button', { name: 'Merge', exact: true }).click()
    await clickTimes(step, 6)
    await expect(step).toBeDisabled()
    await expect(row(page, 'M')).toContainText('parents E and D')
    const files = await fig.getByTestId('files').locator('div').allTextContents()
    await fig.getByRole('button', { name: 'Rebase', exact: true }).click()
    await clickTimes(step, 7)
    await expect(readoutValue(page, 'new commits')).toHaveText("C', D'")
    await expect(readoutValue(page, 'names moved')).toHaveText("feature: D → D'")
    await expect(row(page, 'C')).toContainText('left behind')
    await clickTimes(step, 2)
    await expect(step).toBeDisabled()
    expect((await fig.getByTestId('files').locator('div').allTextContents()).slice(1)).toEqual(files.slice(1))
  })

  test('on a 375 px phone the reader can build a full graph, and nothing runs off the page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const { fig } = await open(page)
    const click = (name: string) => fig.getByRole('button', { name, exact: true }).click()
    await click('Your own')
    for (const name of ['New branch: feature', 'Commit on feature']) await click(name)
    for (let i = 0; i < 3; i += 1) {
      for (const name of ['Switch to main', 'Commit on main', 'Switch to feature', 'Rebase onto main']) await click(name)
    }
    await expect(readoutValue(page, 'commits stored')).toHaveText('9')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    const cut = await fig.locator('li[data-commit]').evaluateAll((rows) => rows.filter((r) => r.scrollWidth > r.clientWidth || r.scrollHeight > r.clientHeight).map((r) => r.textContent))
    expect(cut).toEqual([])
    await click('Commit on feature')
    await expect(readoutValue(page, 'commits stored')).toHaveText(String(MAX_COMMITS))
    await expect(fig.getByRole('button', { name: 'Commit on feature' })).toBeDisabled()
    await click('Back')
    await expect(readoutValue(page, 'commits stored')).toHaveText('9')
    await click('Reset')
    await expect(readoutValue(page, 'commits stored')).toHaveText('2')
  })

  test('links both ways with its related topics', async ({ page }) => {
    const related = ['graph-traversal', 'topological-sort']
    await expectTopicLinks(page, 'git-commits-and-branches', related, related)
  })
})
