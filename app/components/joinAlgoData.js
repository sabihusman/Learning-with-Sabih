// Three ways to carry out the same join, each run for real on two tiny tables and
// recorded step by step. The join is orders.customer_id = customers.id. Every count of
// work is what the algorithm did, not an authored number.

export const CUSTOMERS = [
  { id: 1, name: 'Ana' },
  { id: 2, name: 'Bo' },
  { id: 3, name: 'Cy' },
  { id: 4, name: 'Di' },
]

// in the order they were inserted, which is not customer order
export const ORDERS = [
  { id: 101, customer: 3 },
  { id: 102, customer: 1 },
  { id: 103, customer: 3 },
  { id: 104, customer: 2 },
  { id: 105, customer: 1 },
  { id: 106, customer: 3 },
]

export const ALGORITHMS = [
  { id: 'nested', label: 'Nested loop', unit: 'comparisons' },
  { id: 'hash', label: 'Hash join', unit: 'inserts and lookups' },
  { id: 'merge', label: 'Merge join', unit: 'comparisons' },
]
export const algorithmById = (id) => ALGORITHMS.find((a) => a.id === id)

const pair = (order, customer) => `${order.id} + ${customer.name}`

// Nested loop: for every order, look at every customer.
function nestedFrames() {
  const frames = []
  const output = []
  let work = 0
  ORDERS.forEach((order, o) => {
    CUSTOMERS.forEach((customer, c) => {
      work += 1
      const match = order.customer === customer.id
      if (match) output.push(pair(order, customer))
      frames.push({
        phase: 'compare',
        order: o,
        customer: c,
        match,
        work,
        output: [...output],
        status: `Order ${order.id} (customer ${order.customer}) against ${customer.name} (id ${customer.id}): ${match ? 'a match' : 'no match'}.`,
      })
    })
  })
  return frames
}

// Hash join: put every customer in a hash table keyed by id, then look each order's
// customer_id up in it.
function hashFrames() {
  const frames = []
  const output = []
  const table = new Map()
  let work = 0
  CUSTOMERS.forEach((customer, c) => {
    work += 1
    table.set(customer.id, c)
    frames.push({ phase: 'build', customer: c, built: c + 1, work, output: [], status: `Build: put ${customer.name} in the hash table under key ${customer.id}.` })
  })
  ORDERS.forEach((order, o) => {
    work += 1
    const c = table.get(order.customer)
    output.push(pair(order, CUSTOMERS[c]))
    frames.push({
      phase: 'probe',
      order: o,
      customer: c,
      match: true,
      built: CUSTOMERS.length,
      work,
      output: [...output],
      status: `Probe: look up key ${order.customer} for order ${order.id}. One lookup finds ${CUSTOMERS[c].name}.`,
    })
  })
  return frames
}

// The orders in customer order, as a merge join needs them.
export const ORDERS_SORTED = [...ORDERS].sort((a, b) => a.customer - b.customer || a.id - b.id)

// Merge join: both inputs in key order, one pointer in each, always advancing the
// pointer whose key is behind.
function mergeFrames() {
  const frames = []
  const output = []
  let work = 0
  let o = 0
  let c = 0
  frames.push({ phase: 'sort', work, output: [], status: 'First both inputs must be in customer order. The customers already are; the orders are sorted.' })
  while (o < ORDERS_SORTED.length && c < CUSTOMERS.length) {
    const order = ORDERS_SORTED[o]
    const customer = CUSTOMERS[c]
    work += 1
    const match = order.customer === customer.id
    if (match) output.push(pair(order, customer))
    let move = 'the customer pointer moves on'
    if (match) move = 'a match, and the order pointer moves on'
    else if (order.customer < customer.id) move = 'the order pointer moves on'
    frames.push({
      phase: 'compare',
      order: o,
      customer: c,
      match,
      work,
      output: [...output],
      status: `Order ${order.id} (customer ${order.customer}) against ${customer.name} (id ${customer.id}): ${move}.`,
    })
    if (match || order.customer < customer.id) o += 1
    else c += 1
  }
  return frames
}

export function buildFrames(algorithm) {
  if (algorithm === 'hash') return hashFrames()
  if (algorithm === 'merge') return mergeFrames()
  return nestedFrames()
}

// The work each algorithm does on larger tables, by the same counting: one unit per
// comparison, insert or lookup. Merge join assumes both inputs arrive already sorted.
export function workAtScale(algorithm, orders, customers) {
  return algorithm === 'nested' ? orders * customers : orders + customers
}
export const SCALE = { orders: 100000, customers: 1000 }
