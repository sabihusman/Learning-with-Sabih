// Deterministic simulation for the Message Queues topic (Systems and Networking).
//
// One producer, one bounded queue, one consumer, advanced one tick at a time.
// Rates are whole messages per tick, so nothing is random and every run with the
// same settings and the same button presses gives the same numbers. Each tick:
//
//   1. The consumer takes up to `consumer` of the oldest messages, the ones that
//      were already waiting when the tick began.
//   2. The producer makes `producer` new messages (plus the burst, if one was
//      pressed), unless it is blocked holding messages that did not fit last tick.
//   3. The producer puts what it holds into the queue, up to the capacity.
//      "drop": whatever does not fit is thrown away.
//      "block": whatever does not fit stays with the producer, which counts as
//      blocked for the tick and makes nothing new until it has handed it all over.
//
// A message's wait is the number of end-of-tick snapshots it has spent in the
// queue. With that definition the sum of the depth snapshots equals the sum of
// the waits, so Little's law (average depth = arrival rate x average wait) holds
// exactly over any run that starts and ends with an empty queue.
//
// step() is a pure function of (state, settings): it returns a new state and
// never mutates its input. Every readout the figure shows is derived from it.

export const BURST = 12
export const MAX_TICK = 240
export const DEFAULTS = { producer: 3, consumer: 4, capacity: 20, mode: 'block' }
export const PRODUCER_RANGE = [0, 8]
export const CONSUMER_RANGE = [1, 8]
export const CAPACITY_RANGE = [5, 30]
export const MODES = [
  { id: 'block', label: 'Block the producer' },
  { id: 'drop', label: 'Drop when full' },
]

export function initialState() {
  return {
    tick: 0,
    queue: [], // enqueue tick of each waiting message, oldest first
    held: 0, // messages the blocked producer is still holding
    burstPending: false,
    produced: 0,
    delivered: 0,
    dropped: 0,
    blockedTicks: 0,
    waitSum: 0, // total wait of delivered messages, in ticks
    lastWait: null, // wait of the most recently delivered message
    history: [0], // depth at the end of every tick, starting from tick 0
  }
}

export function requestBurst(s) {
  return { ...s, burstPending: true }
}

export function step(s, { producer, consumer, capacity, mode }) {
  const t = s.tick + 1
  const queue = [...s.queue]

  // 1. consumer: the oldest messages leave first
  const taken = queue.splice(0, Math.min(consumer, queue.length))
  let waitSum = s.waitSum
  for (const e of taken) waitSum += t - e
  const lastWait = taken.length > 0 ? t - taken[taken.length - 1] : s.lastWait

  // 2. producer: makes new messages only while it holds none
  let held = s.held
  let produced = s.produced
  if (held === 0) {
    const made = producer + (s.burstPending ? BURST : 0)
    held = made
    produced += made
  }

  // 3. hand over what fits
  const space = Math.max(0, capacity - queue.length)
  const accepted = Math.min(held, space)
  for (let i = 0; i < accepted; i += 1) queue.push(t)
  let rest = held - accepted
  let dropped = s.dropped
  let blockedTicks = s.blockedTicks
  if (mode === 'drop') {
    dropped += rest
    rest = 0
  } else if (rest > 0) {
    blockedTicks += 1
  }

  return {
    tick: t,
    queue,
    held: rest,
    burstPending: s.held > 0 ? s.burstPending : false,
    produced,
    delivered: s.delivered + taken.length,
    dropped,
    blockedTicks,
    waitSum,
    lastWait,
    history: [...s.history, queue.length],
  }
}

// Run n ticks from a state with fixed settings.
export function run(s, settings, n) {
  let out = s
  for (let i = 0; i < n; i += 1) out = step(out, settings)
  return out
}

export const depth = (s) => s.queue.length

// How long the oldest waiting message has waited, counting the tick it arrived in.
export const oldestWait = (s) => (s.queue.length === 0 ? 0 : s.tick - s.queue[0] + 1)

export const averageWait = (s) => (s.delivered === 0 ? 0 : s.waitSum / s.delivered)

// Average depth over the end-of-tick snapshots for ticks 1..tick.
export function averageDepth(s) {
  if (s.tick === 0) return 0
  let sum = 0
  for (let i = 1; i < s.history.length; i += 1) sum += s.history[i]
  return sum / s.tick
}
