// A network small enough to check by hand: two inputs, two hidden neurons (tanh), one
// output (sigmoid), with a bias on every neuron. One training example, one loss, and
// the gradient of that loss for each of the nine numbers the network can change.
// Starting values are hand-set; everything else is computed from them.

export const EXAMPLE = { x: [1, 0.5], y: 1 }

// w[j][i] is the weight from input i to hidden neuron j; b[j] is that neuron's bias;
// v[j] is the weight from hidden neuron j to the output; c is the output's bias.
export const INITIAL = {
  w: [
    [0.5, -0.4],
    [0.3, 0.8],
  ],
  b: [0.1, -0.2],
  v: [0.6, -0.5],
  c: 0.1,
}

export const RATES = [0.1, 0.5, 2]

// The nine adjustable numbers, with where each one sits.
export const PARAMS = [
  { id: 'w11', kind: 'weight', layer: 'hidden', j: 0, i: 0, label: 'x1 to h1' },
  { id: 'w12', kind: 'weight', layer: 'hidden', j: 0, i: 1, label: 'x2 to h1' },
  { id: 'w21', kind: 'weight', layer: 'hidden', j: 1, i: 0, label: 'x1 to h2' },
  { id: 'w22', kind: 'weight', layer: 'hidden', j: 1, i: 1, label: 'x2 to h2' },
  { id: 'b1', kind: 'bias', layer: 'hidden', j: 0, label: 'bias of h1' },
  { id: 'b2', kind: 'bias', layer: 'hidden', j: 1, label: 'bias of h2' },
  { id: 'v1', kind: 'weight', layer: 'output', j: 0, label: 'h1 to output' },
  { id: 'v2', kind: 'weight', layer: 'output', j: 1, label: 'h2 to output' },
  { id: 'c', kind: 'bias', layer: 'output', label: 'bias of the output' },
]
export const PARAM_IDS = PARAMS.map((p) => p.id)
export const paramById = (id) => PARAMS.find((p) => p.id === id)

const clone = (net) => ({ w: net.w.map((row) => row.slice()), b: net.b.slice(), v: net.v.slice(), c: net.c })

export function getParam(net, id) {
  const p = paramById(id)
  if (p.layer === 'output') return p.kind === 'bias' ? net.c : net.v[p.j]
  return p.kind === 'bias' ? net.b[p.j] : net.w[p.j][p.i]
}

// A copy of the network with one number changed. Never mutates its argument.
export function withParam(net, id, value) {
  const p = paramById(id)
  const next = clone(net)
  if (p.layer === 'output') {
    if (p.kind === 'bias') next.c = value
    else next.v[p.j] = value
  } else if (p.kind === 'bias') next.b[p.j] = value
  else next.w[p.j][p.i] = value
  return next
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z))

// Forward pass: each hidden neuron takes a weighted sum of the inputs plus its bias and
// passes it through tanh; the output does the same with the hidden values and a sigmoid.
export function forward(net, x = EXAMPLE.x) {
  const z = net.w.map((row, j) => row[0] * x[0] + row[1] * x[1] + net.b[j])
  const h = z.map(Math.tanh)
  const zo = net.v[0] * h[0] + net.v[1] * h[1] + net.c
  return { z, h, zo, yhat: sigmoid(zo) }
}

// Cross-entropy loss for one example: -ln(p) when the right answer is 1, -ln(1 - p)
// when it is 0, where p is the predicted probability.
export function loss(net, example = EXAMPLE) {
  const { yhat } = forward(net, example.x)
  return -(example.y * Math.log(yhat) + (1 - example.y) * Math.log(1 - yhat))
}

// The factors whose product is the gradient of the loss for one number: the chain
// backpropagation follows from the output back to that number.
export function gradientFactors(net, id, example = EXAMPLE) {
  const p = paramById(id)
  const { h, yhat } = forward(net, example.x)
  const factors = [{ label: 'error at the output (prediction minus target)', value: yhat - example.y }]
  if (p.layer === 'output') {
    if (p.kind === 'weight') factors.push({ label: `value of h${p.j + 1}`, value: h[p.j] })
    return factors
  }
  factors.push({ label: `weight from h${p.j + 1} to the output`, value: net.v[p.j] })
  factors.push({ label: `slope of h${p.j + 1}'s activation`, value: 1 - h[p.j] ** 2 })
  if (p.kind === 'weight') factors.push({ label: `input x${p.i + 1}`, value: example.x[p.i] })
  return factors
}

export function gradient(net, id, example = EXAMPLE) {
  return gradientFactors(net, id, example).reduce((product, f) => product * f.value, 1)
}

// What the loss actually does when one number is raised by `delta`.
export function nudgeEffect(net, id, delta = 0.01, example = EXAMPLE) {
  return loss(withParam(net, id, getParam(net, id) + delta), example) - loss(net, example)
}

// The update rule: new value = value - rate x gradient.
export function updatedValue(net, id, rate, example = EXAMPLE) {
  return getParam(net, id) - rate * gradient(net, id, example)
}

// Apply the rule to the listed numbers at once. Every gradient is taken at the
// network as it stands before any of them changes.
export function applyUpdates(net, ids, rate, example = EXAMPLE) {
  const values = ids.map((id) => updatedValue(net, id, rate, example))
  return ids.reduce((next, id, k) => withParam(next, id, values[k]), net)
}
