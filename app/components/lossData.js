// Three loss functions on one yes-or-no prediction, computed exactly. A model gives a
// score z; the sigmoid turns it into p, the predicted probability of "yes". The true
// answer is y, 1 for yes and 0 for no.
//
//   squared error  (y - p)^2
//   cross-entropy  -ln(p) when y = 1, -ln(1 - p) when y = 0
//   hinge          max(0, 1 - t z), with t = +1 for yes and -1 for no; it uses the
//                  score directly and has no probability in it
//
// Each loss also has a gradient with respect to the score: how hard, and which way,
// training pushes the score. That is what gradient descent actually follows.

export const LOSSES = [
  { id: 'squared', label: 'Squared error' },
  { id: 'cross', label: 'Cross-entropy' },
  { id: 'hinge', label: 'Hinge' },
]

export const sigmoid = (z) => 1 / (1 + Math.exp(-z))
export const logit = (p) => Math.log(p / (1 - p))

// The probabilities the figure lets a prediction take: never exactly 0 or 1, where
// cross-entropy is infinite and the score would have to be infinite too.
export const P_MIN = 0.01
export const P_MAX = 0.99

export function loss(id, p, y) {
  if (id === 'squared') return (y - p) ** 2
  if (id === 'cross') return y === 1 ? -Math.log(p) : -Math.log(1 - p)
  const t = y === 1 ? 1 : -1
  return Math.max(0, 1 - t * logit(p))
}

// d(loss)/d(score). Squared error goes through the sigmoid's slope p(1 - p), which
// is why its push fades when p is near 0 or 1, right or wrong.
export function gradient(id, p, y) {
  if (id === 'squared') return 2 * (p - y) * p * (1 - p)
  if (id === 'cross') return p - y
  const t = y === 1 ? 1 : -1
  return t * logit(p) < 1 ? -t : 0
}

// Gradient descent on the score alone, for one example whose answer is yes: how many
// steps of size `rate` until the prediction is above one half. The cap only guards
// against a loss that never gets there.
export function stepsToRight(id, p, rate = 1, cap = 10000) {
  let z = logit(p)
  let steps = 0
  while (sigmoid(z) <= 0.5 && steps < cap) {
    z -= rate * gradient(id, sigmoid(z), 1)
    steps += 1
  }
  return steps
}

export const PRESETS = [
  { id: 'right', label: 'confident and right', p: 0.95 },
  { id: 'unsure', label: 'unsure', p: 0.5 },
  { id: 'wrong', label: 'wrong', p: 0.2 },
  { id: 'very-wrong', label: 'confident and wrong', p: 0.01 },
]
