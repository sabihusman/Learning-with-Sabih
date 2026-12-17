// Deterministic simulation for the Idempotency topic (Systems and Networking).
//
// A client sends one payment request, POST /charges for $20, to a server. The
// server may charge the card, and its reply travels back over a network that
// can lose it. A client that hears nothing cannot tell a lost request from a
// lost reply, so after RETRY_S seconds it sends the same request again. The
// first `lost` replies are lost; the next one arrives, so every run ends.
//
// Each press of Step is one event:
//
//   send     The client sends attempt k at t = RETRY_S * (k - 1), carrying the
//            idempotency key if the key is on.
//   handle   The server first purges a stored result that is `ttl` seconds old
//            or older. Then, if the key is on, the key store is on and a result
//            is stored for the key, it returns that stored result and charges
//            nothing. Otherwise it charges the card once more and, if the key
//            and the store are both on, stores the result under the key.
//   reply    The reply is lost (attempts 1 to `lost`) or arrives, which ends
//            the run.
//
// A key without a store changes nothing: the server has nowhere to look it up.
//
// step() is a pure function of (state, settings): it returns a new state and
// never mutates its input. Every readout the figure shows is derived from it.

export const RETRY_S = 10
export const AMOUNT = 20
export const KEY = '7f3a9c'
export const MAX_ATTEMPTS = 4
export const DEFAULTS = { useKey: false, useStore: false, lost: 2, ttl: 60 }
export const LOST_RANGE = [0, MAX_ATTEMPTS - 1]
export const TTL_RANGE = [5, 60]
export const TTL_STEP = 5

// What the next press of Step does.
export const SEND = 'send'
export const HANDLE = 'handle'
export const REPLY = 'reply'

export function initialState() {
  return {
    events: 0,
    t: 0, // seconds since the first attempt was sent
    attempt: 0, // attempts sent so far
    next: SEND,
    charges: [], // { id, attempt, t }
    stored: null, // { response, savedAt } kept under KEY, or null
    pending: null, // the response the server sent for the current attempt
    responses: [], // { attempt, response, lost }
    last: null, // the event the last Step performed
    finished: false,
  }
}

export const isFinished = (s) => s.finished

function send(s, settings) {
  const attempt = s.attempt + 1
  const t = RETRY_S * (attempt - 1)
  return {
    ...s,
    t,
    attempt,
    next: HANDLE,
    last: { kind: SEND, attempt, withKey: settings.useKey },
  }
}

function handle(s, settings) {
  let stored = s.stored
  let expired = false
  if (stored && s.t - stored.savedAt >= settings.ttl) {
    stored = null
    expired = true
  }
  const keyed = settings.useKey && settings.useStore

  if (keyed && stored) {
    return {
      ...s,
      stored,
      pending: { ...stored.response, replayed: true },
      next: REPLY,
      last: { kind: HANDLE, attempt: s.attempt, replayed: true, expired, chargeId: stored.response.chargeId },
    }
  }

  const chargeId = `ch_${s.charges.length + 1}`
  const response = { status: 201, chargeId, replayed: false }
  return {
    ...s,
    charges: [...s.charges, { id: chargeId, attempt: s.attempt, t: s.t }],
    stored: keyed ? { response, savedAt: s.t } : stored,
    pending: response,
    next: REPLY,
    last: { kind: HANDLE, attempt: s.attempt, replayed: false, expired, chargeId, saved: keyed },
  }
}

function reply(s, settings) {
  const lost = s.attempt <= settings.lost && s.attempt < MAX_ATTEMPTS
  return {
    ...s,
    responses: [...s.responses, { attempt: s.attempt, response: s.pending, lost }],
    pending: null,
    next: SEND,
    finished: !lost,
    last: { kind: REPLY, attempt: s.attempt, lost, response: s.pending },
  }
}

export function step(s, settings) {
  if (s.finished) return s
  const moved = s.next === SEND ? send(s, settings) : s.next === HANDLE ? handle(s, settings) : reply(s, settings)
  return { ...moved, events: s.events + 1 }
}

export function run(s, settings, n = Infinity) {
  let out = s
  for (let i = 0; i < n && !out.finished; i++) out = step(out, settings)
  return out
}

// Total charged so far, in dollars.
export const charged = (s) => s.charges.length * AMOUNT

// The response line a client sees, e.g. "201 Created, ch_1 (stored copy)".
export function responseText(r) {
  return `${r.status} Created, ${r.chargeId}${r.replayed ? ' (stored copy)' : ''}`
}
