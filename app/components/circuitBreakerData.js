// Deterministic simulation for the Circuit Breaker topic (Systems and Networking).
//
// One caller makes one call to one dependency on every tick, and a circuit
// breaker sits between them. The dependency is either up or down; a button in
// the figure flips it. Each tick:
//
//   closed     The call goes through. If the dependency is up it succeeds and
//              the count of failures in a row goes back to 0. If it is down the
//              caller waits the full timeout and the call fails; the count goes
//              up by 1, and when it reaches the threshold the breaker opens.
//   open       The call fails fast: the breaker refuses it without calling the
//              dependency, so nobody waits. The cooldown counts down by 1, and
//              when it reaches 0 the breaker goes half-open.
//   half-open  This call is the single trial. If the dependency is up the trial
//              succeeds and the breaker closes. If it is down the trial waits the
//              timeout, fails, and the breaker opens again with a fresh cooldown.
//
// A healthy call takes 40 to 120 ms, drawn from a seeded generator keyed on the
// tick, so every run with the same presses gives the same numbers. A call to a
// down dependency waits TIMEOUT_MS and fails. "Time saved" counts only the calls
// the breaker failed fast while the dependency was down: without the breaker
// each of those would have waited the full timeout.
//
// step() is a pure function of (state, settings): it returns a new state and
// never mutates its input. Every readout the figure shows is derived from it.

// Seeded generator (mulberry32), inline as in tcpUdpData.js, so this topic
// depends on no other topic's data file.
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const TIMEOUT_MS = 2000
export const SEED = 303
export const MAX_TICK = 120
export const DEFAULTS = { threshold: 3, cooldown: 4 }
export const THRESHOLD_RANGE = [2, 6]
export const COOLDOWN_RANGE = [2, 8]

export const CLOSED = 'closed'
export const OPEN = 'open'
export const HALF_OPEN = 'half-open'

// Outcome of one tick's call.
export const OK = 'ok' // went through and succeeded
export const WAITED = 'waited' // went through to a down dependency, waited the timeout, failed
export const FAST = 'fast' // refused by the open breaker without calling the dependency

// Latency of a healthy call on a given tick: 40 to 120 ms, the same every run.
export function healthyLatency(tick) {
  return 40 + Math.floor(mulberry32(SEED * 1000 + tick)() * 81)
}

export function initialState() {
  return {
    tick: 0,
    breaker: CLOSED,
    failures: 0, // failures in a row while closed
    cooldown: 0, // ticks left before an open breaker goes half-open
    depUp: true,
    succeeded: 0,
    waited: 0,
    failedFast: 0,
    savedMs: 0,
    waitedMs: 0,
    last: null, // { tick, outcome, ms, trial }
    history: [], // one entry per tick: { tick, outcome, trial, depUp }
  }
}

export function toggleDependency(s) {
  return { ...s, depUp: !s.depUp }
}

export function step(s, { threshold, cooldown }) {
  const t = s.tick + 1
  const trial = s.breaker === HALF_OPEN
  let { breaker, failures, cooldown: left, succeeded, waited, failedFast, savedMs, waitedMs } = s
  let outcome
  let ms

  if (breaker === OPEN) {
    outcome = FAST
    ms = 0
    failedFast += 1
    if (!s.depUp) savedMs += TIMEOUT_MS
    left -= 1
    if (left <= 0) {
      breaker = HALF_OPEN
      left = 0
    }
  } else if (s.depUp) {
    outcome = OK
    ms = healthyLatency(t)
    succeeded += 1
    breaker = CLOSED
    failures = 0
  } else {
    outcome = WAITED
    ms = TIMEOUT_MS
    waited += 1
    waitedMs += TIMEOUT_MS
    failures = trial ? failures : failures + 1
    if (trial || failures >= threshold) {
      breaker = OPEN
      left = cooldown
    }
  }

  return {
    tick: t,
    breaker,
    failures,
    cooldown: left,
    depUp: s.depUp,
    succeeded,
    waited,
    failedFast,
    savedMs,
    waitedMs,
    last: { tick: t, outcome, ms, trial },
    history: [...s.history, { tick: t, outcome, trial, depUp: s.depUp }],
  }
}

// Run n ticks from a state with fixed settings.
export function run(s, settings, n) {
  let out = s
  for (let i = 0; i < n; i += 1) out = step(out, settings)
  return out
}

// Ticks the dependency was down, and so the calls that would each have waited
// the timeout with no breaker at all.
export const downTicks = (s) => s.history.filter((h) => !h.depUp).length
