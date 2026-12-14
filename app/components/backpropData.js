// Backpropagation on a network small enough to read: 2 inputs, a hidden layer of 3,
// a hidden layer of 2, and one output. One training example. The output uses a
// sigmoid and cross-entropy loss, so the error signal at the output is simply the
// prediction minus the answer (see the Loss Functions topic). Hidden neurons use
// tanh or ReLU. Every value is computed; the starting weights are hand-set.

export const LAYERS = [2, 3, 2, 1]
export const X = [1.0, -0.5]
export const Y = 1

// W[l][j][i]: weight from neuron i of layer l to neuron j of layer l + 1.
export const W = [
  [
    [0.8, -0.6],
    [-0.4, 0.9],
    [0.5, 0.3],
  ],
  [
    [0.7, -0.5, 0.6],
    [-0.3, 0.8, 0.4],
  ],
  [[0.9, -0.7]],
]
export const B = [[0.1, -0.2, 0.05], [0.0, 0.1], [-0.1]]

export const ACTIVATIONS = {
  tanh: { label: 'tanh', f: Math.tanh, slope: (z) => 1 - Math.tanh(z) ** 2 },
  relu: { label: 'ReLU', f: (z) => Math.max(0, z), slope: (z) => (z > 0 ? 1 : 0) },
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z))

// The network with the first hidden neuron's bias replaced, for the saturation control.
export function withBias(b0) {
  return B.map((layer, l) => (l === 0 ? [b0, ...layer.slice(1)] : layer.slice()))
}

// Forward pass: z is each neuron's weighted sum plus bias, a its output.
export function forward(act, biases = B) {
  const { f } = ACTIVATIONS[act]
  const a = [X.slice()]
  const z = [null]
  for (let l = 0; l < W.length; l += 1) {
    const zl = W[l].map((row, j) => row.reduce((s, w, i) => s + w * a[l][i], biases[l][j]))
    z.push(zl)
    const fn = l === W.length - 1 ? sigmoid : f
    a.push(zl.map((v) => fn(v)))
  }
  return { z, a, p: a.at(-1)[0] }
}

export const lossOf = (p) => -Math.log(p) // the answer is yes

// Backward pass: delta[l][j] is d(loss)/d(z) at neuron j of layer l, computed once
// per neuron from the layer after it. Each weight's gradient is then the value
// flowing in times the delta at the far end.
export function backward(act, biases = B) {
  const { slope } = ACTIVATIONS[act]
  const { z, a, p } = forward(act, biases)
  const delta = LAYERS.map((n) => new Array(n).fill(null))
  const last = LAYERS.length - 1
  delta[last][0] = p - Y
  let multiplications = 0
  for (let l = last - 1; l >= 1; l -= 1) {
    for (let i = 0; i < LAYERS[l]; i += 1) {
      let s = 0
      for (let j = 0; j < LAYERS[l + 1]; j += 1) {
        s += W[l][j][i] * delta[l + 1][j]
        multiplications += 1
      }
      delta[l][i] = s * slope(z[l][i])
      multiplications += 1
    }
  }
  const gradW = W.map((layer, l) =>
    layer.map((row, j) =>
      row.map((_, i) => {
        multiplications += 1
        return a[l][i] * delta[l + 1][j]
      }),
    ),
  )
  const gradB = B.map((layer, l) => layer.map((_, j) => delta[l + 1][j]))
  return { z, a, p, loss: lossOf(p), delta, gradW, gradB, multiplications }
}

// The same gradient the slow way: add up the product along every path from the
// weight to the output. Used to check the backward pass, and to count its cost.
export function gradientByPaths(act, l, j, i, biases = B) {
  const { slope } = ACTIVATIONS[act]
  const { z, a, p } = forward(act, biases)
  const last = LAYERS.length - 1
  let multiplications = 0
  // sum over paths from neuron j of layer l + 1 to the output
  const walk = (layer, node) => {
    if (layer === last) return p - Y
    let s = 0
    for (let k = 0; k < LAYERS[layer + 1]; k += 1) {
      s += W[layer][k][node] * walk(layer + 1, k)
      multiplications += 1
    }
    multiplications += 1
    return s * slope(z[layer][node])
  }
  const g = a[l][i] * walk(l + 1, j)
  multiplications += 1
  return { g, multiplications }
}

export function countPathMultiplications(act) {
  let total = 0
  W.forEach((layer, l) => layer.forEach((row, j) => row.forEach((_, i) => (total += gradientByPaths(act, l, j, i).multiplications))))
  return total
}

// The same two counts for a fully connected network of any shape, by formula:
// the backward pass touches each weight a fixed number of times, while following
// paths repeats the work for every weight behind a layer.
export function costForShape(widths) {
  let weights = 0
  for (let l = 0; l < widths.length - 1; l += 1) weights += widths[l] * widths[l + 1]
  // backward pass: one multiply per weight to send deltas back, one per hidden
  // neuron for the slope, one per weight for its gradient
  const hidden = widths.slice(1, -1).reduce((s, n) => s + n, 0)
  const backprop = 2 * weights - widths[0] * widths[1] + hidden
  // paths: for a weight into layer l + 1, the work of walking every path onward
  const walkCost = new Array(widths.length).fill(0) // cost of walk() from one node of a layer
  for (let l = widths.length - 2; l >= 1; l -= 1) walkCost[l] = widths[l + 1] * (1 + walkCost[l + 1]) + 1
  let paths = 0
  for (let l = 0; l < widths.length - 1; l += 1) paths += widths[l] * widths[l + 1] * (walkCost[l + 1] + 1)
  return { weights, backprop, paths }
}

// Steps of the stepper: every neuron forward, then every neuron backward.
export const STEPS = [
  ...LAYERS.flatMap((n, l) => (l === 0 ? [] : Array.from({ length: n }, (_, j) => ({ pass: 'forward', layer: l, node: j })))),
  ...LAYERS.map((n, l) => ({ n, l }))
    .filter(({ l }) => l > 0)
    .reverse()
    .flatMap(({ n, l }) => Array.from({ length: n }, (_, j) => ({ pass: 'backward', layer: l, node: j }))),
]
