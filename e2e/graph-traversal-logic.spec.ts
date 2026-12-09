import { test, expect } from '@playwright/test'
import { buildTrace } from '../app/components/graphTraversalData'
import { NODE_IDS, buildAdjacency } from '../app/components/graphData'

// The figure's loop marks a node visited when it leaves the frontier. With a stack
// that is a true depth-first search; with a queue it is ordinary breadth-first
// search. Both are checked against independent definitions from every start.

const ADJ = buildAdjacency()
const orderOf = (frames: ReturnType<typeof buildTrace>) => {
  const last = frames[frames.length - 1].order
  return [...last.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0]).join('')
}

function recursiveDfs(start: string) {
  const seen = new Set<string>()
  const out: string[] = []
  const go = (n: string) => {
    seen.add(n)
    out.push(n)
    for (const nb of ADJ[n]) if (!seen.has(nb)) go(nb)
  }
  go(start)
  return out.join('')
}

function levelBfs(start: string) {
  const seen = new Set([start])
  const q = [start]
  const out: string[] = []
  while (q.length) {
    const n = q.shift()!
    out.push(n)
    for (const nb of ADJ[n]) if (!seen.has(nb)) (seen.add(nb), q.push(nb))
  }
  return out.join('')
}

test('the stack version is a true depth-first search from every start', () => {
  for (const s of NODE_IDS) expect(orderOf(buildTrace('dfs', s)), `DFS from ${s}`).toBe(recursiveDfs(s))
})

test('the queue version is breadth-first search from every start', () => {
  for (const s of NODE_IDS) expect(orderOf(buildTrace('bfs', s)), `BFS from ${s}`).toBe(levelBfs(s))
})

test('from A: BFS visits H eighth, DFS goes A B C F E D G H, and a skipped copy is a step', () => {
  expect(orderOf(buildTrace('bfs', 'A'))).toBe('ABDCEGFH')
  const dfs = buildTrace('dfs', 'A')
  expect(orderOf(dfs)).toBe('ABCFEDGH')
  expect(dfs.filter((f) => f.skipped).length).toBe(4)
  expect(dfs.every((f) => !(f.skipped && f.current))).toBe(true)
})
