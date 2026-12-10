// Pure traversal logic for the Graph Traversal figure (no React, no DOM), so the
// visit orders can be tested directly (e2e/graph-traversal-logic.spec.ts).

import { buildAdjacency } from './graphData'

const ADJ = buildAdjacency()

// Real, deterministic BFS/DFS over the shared graph. Both use the SAME loop. The
// algorithmic difference is the frontier data structure: BFS dequeues the front (FIFO
// queue), DFS pops the top (LIFO stack). DFS additionally scans each node's neighbours in
// reverse, which is presentational, not algorithmic: under LIFO, reversing the push order
// makes nodes come OFF the frontier alphabetically, so DFS descends into a node's first
// neighbour rather than its last. Neighbours come from buildAdjacency() in fixed
// alphabetical order, so every run is reproducible.
//
// A node is marked visited when it LEAVES the frontier, not when it joins it. That is
// what makes the stack version a true depth-first search (it matches the recursive
// definition from every start; marking on entry would not), and it leaves BFS's visit
// order unchanged. The price is that a node can wait in the frontier twice; the later
// copy is skipped when it comes off, and the figure shows that skip as a step.
// Returns one frame per step: frame 0 has just the start in the frontier; each later
// frame is one node taken off the frontier, either visited or skipped.
export function buildTrace(algo, start) {
  const visited = new Set()
  const frontier = [start]
  const order = new Map()
  const frames = [{ order: new Map(), current: null, skipped: null, frontier: [...frontier] }]
  while (frontier.length) {
    const node = algo === 'bfs' ? frontier.shift() : frontier.pop()
    if (visited.has(node)) {
      frames.push({ order: new Map(order), current: null, skipped: node, frontier: [...frontier] })
      continue
    }
    visited.add(node)
    order.set(node, order.size + 1)
    const neighbours = algo === 'bfs' ? ADJ[node] : [...ADJ[node]].reverse()
    for (const nb of neighbours) {
      if (!visited.has(nb)) frontier.push(nb)
    }
    frames.push({ order: new Map(order), current: node, skipped: null, frontier: [...frontier] })
  }
  return frames
}
