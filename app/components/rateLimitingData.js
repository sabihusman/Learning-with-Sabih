import { mulberry32 } from './overfittingData.js'

const random = mulberry32(302)
const arrivals = Array.from({ length: 20 }, () => Math.floor(random() * 6))

export function initialBucket(capacity) {
  return { tick: 0, tokens: capacity, allowed: 0, limited: 0, retryAfterSeconds: null }
}

// Requests within the same tick share the current balance. A burst uses this
// function directly, so it cannot refill the bucket or advance the clock.
export function admitRequests(bucket, requests) {
  const allowed = Math.min(bucket.tokens, requests)
  const limited = requests - allowed
  return {
    ...bucket,
    tokens: bucket.tokens - allowed,
    allowed,
    limited,
    // With a positive refill rate and one-second ticks, another token
    // becomes available at the next tick. A competing request can consume it first.
    retryAfterSeconds: limited > 0 ? 1 : null,
  }
}

// Refill at the start of a tick, then admit that second's arriving requests.
// The traffic seed is independent of the rate and capacity controls.
export function stepBucket(bucket, capacity, refillRate, requests = arrivals[bucket.tick % arrivals.length]) {
  const replenished = {
    ...bucket,
    tick: bucket.tick + 1,
    tokens: Math.min(capacity, bucket.tokens + refillRate),
  }
  return admitRequests(replenished, requests)
}
