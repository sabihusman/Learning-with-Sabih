// EXPLAIN shows the plan the planner chose and its estimates. EXPLAIN ANALYZE runs the
// query and adds what really happened. This module is a small, stated cost model, not
// a database: the planner picks the plan with the lower ESTIMATED cost, and the "run"
// charges the same model for the ACTUAL number of rows.
//
// Query: customers in one country, joined to their orders.
//   customers: 100,000 rows.  orders: 2,000,000 rows, 20 per customer, with an index
//   on orders.customer_id.

export const CUSTOMER_ROWS = 100000
export const ORDER_ROWS = 2000000
export const ORDERS_PER_CUSTOMER = 20
const MS_PER_UNIT = 0.001 // one cost unit is one row read in sequence

// cost units
const SEQ_ROW = 1
const INDEX_DESCENT = 3 // page reads down the tree
const RANDOM_ROW = 4 // fetching one row through an index pointer
const HASH_BUILD_ROW = 1
const HASH_PROBE_ROW = 0.1

export const SCENARIOS = [
  { id: 'few', label: 'Statistics up to date, few matches', estimated: 50, actual: 50 },
  { id: 'stale', label: 'Statistics out of date', estimated: 50, actual: 60000 },
  { id: 'refreshed', label: 'Statistics refreshed', estimated: 60000, actual: 60000 },
]
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id)

// The two candidate plans as lists of steps. `cost(n)` is each step's cost when n
// customers pass the filter; `rows(n)` is the rows it produces.
const PLANS = {
  nested: {
    name: 'Nested Loop',
    steps: [
      { id: 'scan-customers', depth: 1, label: "Seq Scan on customers (country = 'PT')", cost: () => CUSTOMER_ROWS * SEQ_ROW, rows: (n) => n },
      { id: 'index-orders', depth: 1, label: 'Index Scan on orders, once per customer', cost: (n) => n * (INDEX_DESCENT + ORDERS_PER_CUSTOMER * RANDOM_ROW), rows: (n) => n * ORDERS_PER_CUSTOMER },
    ],
  },
  hash: {
    name: 'Hash Join',
    steps: [
      { id: 'scan-customers', depth: 2, label: "Seq Scan on customers (country = 'PT')", cost: () => CUSTOMER_ROWS * SEQ_ROW, rows: (n) => n },
      { id: 'hash-build', depth: 1, label: 'Hash (build a table of those customers)', cost: (n) => n * HASH_BUILD_ROW, rows: (n) => n },
      { id: 'scan-orders', depth: 1, label: 'Seq Scan on orders, probing the hash table (rows that match)', cost: () => ORDER_ROWS * (SEQ_ROW + HASH_PROBE_ROW), rows: (n) => n * ORDERS_PER_CUSTOMER },
    ],
  },
}
export const PLAN_IDS = Object.keys(PLANS)
export const planName = (id) => PLANS[id].name

export function planCost(planId, n) {
  return PLANS[planId].steps.reduce((sum, step) => sum + step.cost(n), 0)
}

// The planner's choice: the lower estimated cost, from its estimate of matching rows.
export function choosePlan(estimatedRows) {
  return planCost('nested', estimatedRows) <= planCost('hash', estimatedRows) ? 'nested' : 'hash'
}

export const toMs = (cost) => cost * MS_PER_UNIT

// What EXPLAIN ANALYZE would report for a scenario: the chosen plan, its top line, and
// each step with estimated rows, actual rows, and when it ran. Steps run one after
// another in this model, so each starts where the last one ended.
export function explain(scenarioId) {
  const s = scenarioById(scenarioId)
  const planId = choosePlan(s.estimated)
  let clock = 0
  const steps = PLANS[planId].steps.map((step) => {
    const ms = toMs(step.cost(s.actual))
    const row = { id: step.id, depth: step.depth, label: step.label, estimatedRows: step.rows(s.estimated), actualRows: step.rows(s.actual), startMs: clock, endMs: clock + ms }
    clock += ms
    return row
  })
  const other = planId === 'nested' ? 'hash' : 'nested'
  return {
    scenario: s,
    planId,
    planName: PLANS[planId].name,
    estimatedCost: planCost(planId, s.estimated),
    estimatedRows: s.estimated * ORDERS_PER_CUSTOMER,
    actualRows: s.actual * ORDERS_PER_CUSTOMER,
    actualMs: clock,
    steps,
    // how far off the row estimate was, as a multiple (1 means exact)
    misestimate: s.actual / s.estimated,
    otherPlan: { planId: other, planName: PLANS[other].name, actualMs: toMs(planCost(other, s.actual)) },
  }
}

// The number of matching customers at which the two plans cost the same.
export function crossover() {
  let n = 0
  while (planCost('nested', n) <= planCost('hash', n)) n += 1
  return n
}
