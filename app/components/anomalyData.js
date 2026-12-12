// Three operations tried on two shapes of the same data: one wide table, and the same
// facts split into users and plans. Each operation is carried out on a copy of the
// rows, and the anomaly, if any, is detected from the result, not asserted.

// The wide table: one row per user, with the user's plan and that plan's price.
export const WIDE = [
  { user_id: 1, name: 'Ava', plan: 'pro', plan_price: 20 },
  { user_id: 2, name: 'Ben', plan: 'pro', plan_price: 20 },
  { user_id: 3, name: 'Cara', plan: 'free', plan_price: 0 },
  { user_id: 4, name: 'Dan', plan: 'team', plan_price: 50 },
]

// The same facts, split.
export const USERS = WIDE.map(({ user_id, name, plan }) => ({ user_id, name, plan }))
export const PLANS = [
  { plan: 'free', plan_price: 0 },
  { plan: 'pro', plan_price: 20 },
  { plan: 'team', plan_price: 50 },
]

export const SHAPES = [
  { id: 'wide', label: 'One wide table' },
  { id: 'split', label: 'Split into users and plans' },
]

export const OPERATIONS = [
  {
    id: 'update',
    label: 'Raise the pro price to 25',
    anomaly: 'update anomaly',
    sql: { wide: "UPDATE user_plans SET plan_price = 25 WHERE user_id = 1;", split: "UPDATE plans SET plan_price = 25 WHERE plan = 'pro';" },
  },
  {
    id: 'insert',
    label: 'Add a max plan at 80, with no users yet',
    anomaly: 'insertion anomaly',
    sql: { wide: "INSERT INTO user_plans (user_id, name, plan, plan_price) VALUES (NULL, NULL, 'max', 80);", split: "INSERT INTO plans (plan, plan_price) VALUES ('max', 80);" },
  },
  {
    id: 'delete',
    label: 'Delete Dan, who has cancelled',
    anomaly: 'deletion anomaly',
    sql: { wide: 'DELETE FROM user_plans WHERE user_id = 4;', split: 'DELETE FROM users WHERE user_id = 4;' },
  },
]
export const operationById = (id) => OPERATIONS.find((o) => o.id === id)

const byText = (a, b) => a.localeCompare(b, 'en')

// Every plan-and-price fact a set of tables states, as "plan=price" strings.
export function priceFacts(tables) {
  const rows = tables.plans ?? tables.wide
  return [...new Set(rows.map((r) => `${r.plan}=${r.plan_price}`))].sort(byText)
}

// Plans that are given more than one price.
export function contradictions(tables) {
  const prices = {}
  for (const fact of priceFacts(tables)) {
    const [plan] = fact.split('=')
    prices[plan] = (prices[plan] ?? 0) + 1
  }
  return Object.keys(prices).filter((plan) => prices[plan] > 1).sort(byText)
}

export function startTables(shape) {
  return shape === 'wide' ? { wide: WIDE.map((r) => ({ ...r })) } : { users: USERS.map((r) => ({ ...r })), plans: PLANS.map((r) => ({ ...r })) }
}

// Carry out one operation on one shape. Returns the tables afterwards, which rows
// changed, whether the database accepted it, and what went wrong, worked out from
// the before and after.
export function attempt(shape, operationId) {
  const before = startTables(shape)
  const after = startTables(shape)
  const changed = [] // "table:index" of rows that were changed or added
  let rejected = null

  if (operationId === 'update') {
    if (shape === 'wide') {
      // the price is on every pro row, and this statement names only one of them
      after.wide[0].plan_price = 25
      changed.push('wide:0')
    } else {
      const i = after.plans.findIndex((p) => p.plan === 'pro')
      after.plans[i].plan_price = 25
      changed.push(`plans:${i}`)
    }
  } else if (operationId === 'insert') {
    if (shape === 'wide') {
      // every row of the wide table is a user, and user_id is its key
      rejected = 'user_id is the key of this table and cannot be empty'
    } else {
      after.plans.push({ plan: 'max', plan_price: 80 })
      changed.push(`plans:${after.plans.length - 1}`)
    }
  } else if (operationId === 'delete') {
    if (shape === 'wide') after.wide = after.wide.filter((r) => r.user_id !== 4)
    else after.users = after.users.filter((r) => r.user_id !== 4)
  }

  const lost = priceFacts(before).filter((fact) => !priceFacts(after).includes(fact) && operationId === 'delete')
  const clash = contradictions(after)
  let anomaly = null
  if (clash.length > 0) anomaly = 'update anomaly'
  else if (rejected) anomaly = 'insertion anomaly'
  else if (lost.length > 0) anomaly = 'deletion anomaly'

  return { shape, operationId, tables: after, changed, rejected, lost, clash, anomaly }
}

export function describe(result) {
  const { shape, operationId, anomaly } = result
  if (anomaly === 'update anomaly') return 'Update anomaly: the statement changed one of the two rows that hold the pro price. The table now says pro costs 25 and pro costs 20.'
  if (anomaly === 'insertion anomaly') return `Insertion anomaly: the row is refused, because ${result.rejected}. A plan cannot be recorded until someone is on it.`
  if (anomaly === 'deletion anomaly') return "Deletion anomaly: Dan's row was the only place that said team costs 50. Deleting the user deleted that fact too."
  if (operationId === 'update') return 'No anomaly: the pro price is in one row of plans, so one change is the whole change.'
  if (operationId === 'insert') return 'No anomaly: a plan is a row of plans, whether or not any user has it yet.'
  return `No anomaly: Dan is gone from ${shape === 'split' ? 'users' : 'the table'}, and plans still says team costs 50.`
}
