// One processor core runs three threads in two processes. Process A has two threads,
// T1 and T2; process B has one, B1. Every thread runs the same two lines:
//   count = count + 1      count lives on its process's heap
//   i = i + 1              i is a local variable, in the thread's own stack frame
// The schedule below alternates running a line with a context switch, so the figure can
// show which memory is shared and which switches change the address space.

export const THREADS = [
  { id: 'T1', process: 'A' },
  { id: 'T2', process: 'A' },
  { id: 'B1', process: 'B' },
]
export const processOf = (t) => THREADS.find((x) => x.id === t).process

export const SCHEDULE = [
  { kind: 'run', thread: 'T1', line: 'count' },
  { kind: 'switch', to: 'T2' },
  { kind: 'run', thread: 'T2', line: 'count' },
  { kind: 'switch', to: 'B1' },
  { kind: 'run', thread: 'B1', line: 'count' },
  { kind: 'switch', to: 'T1' },
  { kind: 'run', thread: 'T1', line: 'local' },
  { kind: 'switch', to: 'T2' },
  { kind: 'run', thread: 'T2', line: 'local' },
]

export function initialState() {
  return {
    running: 'T1',
    count: { A: 0, B: 0 },
    local: { T1: 0, T2: 0, B1: 0 },
    // where each thread's registers (program counter, stack pointer) are: on the core,
    // saved by the operating system, or not yet started
    regs: { T1: 'on the core', T2: 'not started', B1: 'not started' },
    switches: { thread: 0, process: 0 },
  }
}

// Apply one event; returns the new state and a note of what changed, for the figure.
export function apply(state, ev) {
  const s = structuredClone(state)
  if (ev.kind === 'run') {
    const p = processOf(ev.thread)
    if (ev.line === 'count') {
      const before = s.count[p]
      s.count[p] = before + 1
      return { state: s, changed: `count-${p}`, text: `${ev.thread} reads count = ${before} from process ${p}'s heap and writes ${before + 1}.` }
    }
    const before = s.local[ev.thread]
    s.local[ev.thread] = before + 1
    return { state: s, changed: `local-${ev.thread}`, text: `${ev.thread} adds 1 to its own i, in its own stack: ${before} becomes ${before + 1}.` }
  }
  const from = s.running
  const sameProcess = processOf(from) === processOf(ev.to)
  s.regs[from] = 'saved'
  s.regs[ev.to] = 'on the core'
  s.running = ev.to
  if (sameProcess) s.switches.thread += 1
  else s.switches.process += 1
  const text = sameProcess
    ? `Context switch, ${from} to ${ev.to}: the operating system saves ${from}'s registers and loads ${ev.to}'s. Both are in process ${processOf(from)}, so the memory map stays the same.`
    : `Context switch, ${from} to ${ev.to}: registers are saved and loaded, and the memory map changes from process ${processOf(from)}'s to process ${processOf(ev.to)}'s.`
  return { state: s, changed: `regs-${ev.to}`, text }
}

// State after the first n events.
export function stateAt(n) {
  let st = initialState()
  let last = null
  for (const ev of SCHEDULE.slice(0, n)) {
    last = apply(st, ev)
    st = last.state
  }
  return { state: st, last }
}
