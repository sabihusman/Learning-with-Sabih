// Train, validation and test sets, and what happens when the test set is used to
// choose a model. Everything is computed: seeded data from one curve plus noise, real
// ridge-regularised polynomial fits, and a large fresh sample standing in for the
// data the model will meet after it ships.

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

function gauss(rng) {
  const u1 = Math.max(rng(), 1e-9)
  const u2 = rng()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

// the same trend as the Overfitting topic
export const truth = (x) => Math.sin(2 * Math.PI * x * 0.8) + 0.4 * x
export const NOISE = 0.25

function sample(n, seed, spread = false) {
  const rng = mulberry32(seed)
  return Array.from({ length: n }, (_, i) => {
    const x = spread ? (i + rng()) / n : rng()
    return { x, y: truth(x) + NOISE * gauss(rng) }
  })
}

export const SIZES = { train: 20, validation: 15, test: 15, fresh: 2000 }

// Features on x scaled to [-1, 1], so high powers stay well conditioned.
const features = (x, degree) => {
  const u = 2 * x - 1
  const f = [1]
  for (let k = 1; k <= degree; k += 1) f.push(f[k - 1] * u)
  return f
}

function solve(a, b) {
  const n = b.length
  const m = a.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c += 1) {
    let p = c
    for (let r = c + 1; r < n; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    ;[m[c], m[p]] = [m[p], m[c]]
    for (let r = c + 1; r < n; r += 1) {
      const f = m[r][c] / m[c][c]
      for (let k = c; k <= n; k += 1) m[r][k] -= f * m[c][k]
    }
  }
  const w = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r -= 1) {
    let s = m[r][n]
    for (let k = r + 1; k < n; k += 1) s -= m[r][k] * w[k]
    w[r] = s / m[r][r]
  }
  return w
}

// Ridge regression: minimise squared error plus lambda times the size of the
// coefficients (the constant term is not penalised).
export function fit(points, degree, lambda) {
  const d = degree + 1
  const ata = Array.from({ length: d }, () => new Array(d).fill(0))
  const aty = new Array(d).fill(0)
  for (const p of points) {
    const f = features(p.x, degree)
    for (let i = 0; i < d; i += 1) {
      aty[i] += f[i] * p.y
      for (let j = 0; j < d; j += 1) ata[i][j] += f[i] * f[j]
    }
  }
  for (let i = 1; i < d; i += 1) ata[i][i] += lambda + 1e-10
  ata[0][0] += 1e-10
  return solve(ata, aty)
}

export const predict = (w, x) => features(x, w.length - 1).reduce((s, f, i) => s + f * w[i], 0)

// Mean squared error of a fitted model on a set of points.
export const mse = (w, points) => points.reduce((s, p) => s + (predict(w, p.x) - p.y) ** 2, 0) / points.length

// The settings to try: every degree from 1 to 12 with six strengths of the penalty,
// in a fixed shuffled order, as a search would try them. Each setting is trained on
// its own 15 of the 20 training points, as separate runs of a real search differ.
export const DEGREES = Array.from({ length: 12 }, (_, i) => i + 1)
export const LAMBDAS = [0, 1e-5, 1e-3, 1e-2, 1e-1, 1]

export const PROTOCOLS = [
  { id: 'leaky', label: 'Choose by the test set', picksBy: 'test' },
  { id: 'clean', label: 'Choose by validation, test once', picksBy: 'validation' },
]

// The best possible error: the noise itself.
export const FLOOR = NOISE * NOISE

// One whole experiment from a set of seeds: the four data sets, every setting's fit
// and scores, and the history of what each protocol keeps and reports.
export function buildExperiment(seeds) {
  const train = sample(SIZES.train, seeds.train, true)
  const validation = sample(SIZES.validation, seeds.validation, true)
  const test = sample(SIZES.test, seeds.test, true)
  const fresh = sample(SIZES.fresh, seeds.fresh)
  const order = DEGREES.flatMap((degree) => LAMBDAS.map((lambda) => ({ degree, lambda })))
  const rng = mulberry32(seeds.order)
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const settings = order.map((s, i) => {
    const pick = mulberry32(1000 + i)
    const subset = train
      .map((p) => ({ p, r: pick() }))
      .sort((a, b) => a.r - b.r)
      .slice(0, 15)
      .map((o) => o.p)
    const w = fit(subset, s.degree, s.lambda)
    return { ...s, index: i, w, train: mse(w, subset), validation: mse(w, validation), test: mse(w, test), fresh: mse(w, fresh) }
  })
  const history = (protocolId, tried = settings.length) => {
    const key = PROTOCOLS.find((p) => p.id === protocolId).picksBy
    const steps = []
    let best = null
    for (let i = 0; i < tried; i += 1) {
      const s = settings[i]
      if (!best || s[key] < best[key]) best = s
      steps.push({ tried: i + 1, best, reported: best.test, real: best.fresh, chosenBy: best[key] })
    }
    return steps
  }
  return { train, validation, test, fresh, settings, history }
}

// The draw the figure shows. It was picked from 240 combinations of validation and
// test seeds because it shows the effect clearly; the page gives the average over all
// 240, which e2e/leakage-logic.spec.ts recomputes.
export const SEEDS = { train: 11, validation: 203, test: 331, fresh: 44, order: 5 }
export const EXPERIMENT = buildExperiment(SEEDS)
export const SETTINGS = EXPERIMENT.settings
export const history = EXPERIMENT.history
