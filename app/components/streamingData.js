// Buffer simulation for the streaming topic. The buffer level genuinely
// integrates: every tick adds what the network delivered and subtracts what
// playback consumed, and the stall/resume states fall out of that arithmetic.
// The rates and units are illustrative (seconds of video, x realtime), not a
// real codec or player.

// All rates are in seconds of video per second of wall clock.
export const PLAYBACK_RATE = 1 // steady playback: 1s of video per second
export const NET_MIN = 0
export const NET_MAX = 3
export const NET_DEFAULT = 1.6

export const BUFFER_CAP = 10 // the player stops downloading past this
export const BUFFER_START = 3 // seconds buffered when the demo loads
export const RESUME_SEC = 2 // a stalled player waits for this much before resuming

export const TICK_MS = 150 // simulation cadence (setInterval period)

// One simulation tick: returns the next {buffer, stalled} given the current
// state, the network rate, and the tick length in seconds. Pure, so it can be
// tested and inspected directly.
//
// While stalled, playback consumes nothing (the video is frozen) but the
// network keeps filling; playback resumes once RESUME_SEC is buffered.
// The buffer never exceeds BUFFER_CAP (the player pauses downloading) and
// never goes below zero.
export function tick(state, netRate, dtSec) {
  const draining = state.stalled ? 0 : PLAYBACK_RATE
  const next = Math.max(0, Math.min(BUFFER_CAP, state.buffer + (netRate - draining) * dtSec))
  let stalled = state.stalled
  if (!stalled && next <= 0) stalled = true
  else if (stalled && next >= RESUME_SEC) stalled = false
  return { buffer: next, stalled }
}

// ── buffer over time, with and without adaptive bitrate (item 41) ─────────────────
// A fixed 60-second network trace, in megabits per second, with two dips: a long
// moderate one and a short deep one. The video exists at three bitrates. Downloading
// at bandwidth B a video encoded at bitrate R adds B / R seconds of video per second.
//
// 'fixed' always downloads the top bitrate. 'abr' is a buffer-based rule (in the spirit
// of Huang et al. 2014): it picks the bitrate from how much video is buffered, low
// when the buffer is nearly empty, high when it is comfortable. Both use the same
// stall and resume rule as tick() above, in whole one-second steps.
export const TRACE_SECONDS = 60
export const LADDER = [
  { label: 'low', mbps: 1 },
  { label: 'medium', mbps: 2.5 },
  { label: 'high', mbps: 5 },
]
// [from second, megabits per second], each holding until the next entry
export const TRACE_STEPS = [
  [0, 8],
  [12, 2],
  [32, 8],
  [42, 0.8],
  [54, 8],
]
export const ABR_MEDIUM_AT = 3 // seconds buffered needed to choose medium
export const ABR_HIGH_AT = 6 // seconds buffered needed to choose high

export function bandwidthAt(t) {
  let mbps = TRACE_STEPS[0][1]
  for (const [from, value] of TRACE_STEPS) if (t >= from) mbps = value
  return mbps
}

export function abrQuality(buffer) {
  if (buffer >= ABR_HIGH_AT) return 2
  if (buffer >= ABR_MEDIUM_AT) return 1
  return 0
}

// One frame per second: the state at the START of second t (buffer, stalled) plus
// what happens during it (bandwidth, quality chosen). frames[TRACE_SECONDS] is the end.
export function simulateTrace(mode) {
  let state = { buffer: BUFFER_START, stalled: false }
  const frames = []
  let stalledSeconds = 0
  let stalls = 0
  let switches = 0
  let megabits = 0
  let lastQuality = null
  for (let t = 0; t < TRACE_SECONDS; t += 1) {
    const mbps = bandwidthAt(t)
    const quality = mode === 'abr' ? abrQuality(state.buffer) : LADDER.length - 1
    if (lastQuality !== null && quality !== lastQuality) switches += 1
    lastQuality = quality
    frames.push({ t, buffer: state.buffer, stalled: state.stalled, mbps, quality, stalledSeconds, stalls, switches })
    const before = state
    state = tick(state, mbps / LADDER[quality].mbps, 1)
    if (before.stalled) stalledSeconds += 1
    if (!before.stalled && state.stalled) stalls += 1
    megabits += LADDER[quality].mbps
  }
  frames.push({ t: TRACE_SECONDS, buffer: state.buffer, stalled: state.stalled, mbps: bandwidthAt(TRACE_SECONDS - 1), quality: lastQuality, stalledSeconds, stalls, switches })
  return { frames, stalls, stalledSeconds, switches, meanMbps: megabits / TRACE_SECONDS }
}
