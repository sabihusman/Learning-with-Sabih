// Fitting a straight line, y = w x + b, to points by least squares. The best line
// has a closed form; gradient descent on the mean squared error reaches the same
// line one step at a time.

const CLEAN = [
  [1, 3],
  [2, 4],
  [3, 4],
  [4, 6],
  [5, 7],
  [6, 7],
  [7, 9],
  [8, 10],
]

export const PRESETS = [
  { id: 'clean', label: 'eight points', points: CLEAN },
  { id: 'outlier', label: 'one outlier', points: CLEAN.map(([x, y]) => (x === 8 ? [8, 2] : [x, y])) },
]

export const STEP_SIZE = 0.02
export const START = { w: 0, b: 0 }

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length

// The least-squares line: w = sum((x - mean x)(y - mean y)) / sum((x - mean x)^2), b = mean y - w mean x.
export function bestFit(points) {
  const mx = mean(points.map((p) => p[0]))
  const my = mean(points.map((p) => p[1]))
  let sxy = 0
  let sxx = 0
  for (const [x, y] of points) {
    sxy += (x - mx) * (y - my)
    sxx += (x - mx) ** 2
  }
  const w = sxy / sxx
  return { w, b: my - w * mx, mx, my, sxy, sxx }
}

export const residuals = (points, w, b) => points.map(([x, y]) => y - (w * x + b))

export const mse = (points, w, b) => mean(residuals(points, w, b).map((r) => r * r))

// One step of gradient descent on the mean squared error.
export function gdStep(points, w, b, lr = STEP_SIZE) {
  let gw = 0
  let gb = 0
  for (const [x, y] of points) {
    const err = w * x + b - y
    gw += (2 * err * x) / points.length
    gb += (2 * err) / points.length
  }
  return { w: w - lr * gw, b: b - lr * gb }
}

export function run(points, steps, start = START, lr = STEP_SIZE) {
  let s = start
  for (let t = 0; t < steps; t += 1) s = gdStep(points, s.w, s.b, lr)
  return s
}

// Steps until the mean squared error is within tol of the best possible.
export function stepsToConverge(points, lr = STEP_SIZE, tol = 1e-4, max = 100000) {
  const best = mse(points, bestFit(points).w, bestFit(points).b)
  let s = START
  for (let t = 1; t <= max; t += 1) {
    s = gdStep(points, s.w, s.b, lr)
    if (mse(points, s.w, s.b) - best < tol) return t
  }
  return -1
}

// Shift x so its mean is zero.
export const centred = (points) => {
  const mx = mean(points.map((p) => p[0]))
  return points.map(([x, y]) => [x - mx, y])
}

// The largest stable step size: 2 / (largest eigenvalue of the loss's curvature).
export function maxStableStep(points) {
  const n = points.length
  const sx = points.reduce((s, p) => s + p[0], 0) / n
  const sxx = points.reduce((s, p) => s + p[0] ** 2, 0) / n
  const a = 2 * sxx
  const c = 2
  const off = 2 * sx
  const tr = a + c
  const det = a * c - off * off
  const top = (tr + Math.sqrt(tr * tr - 4 * det)) / 2
  return 2 / top
}
