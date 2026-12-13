// SQL injection, run for real at a small scale. A lookup page builds this query:
//
//   SELECT id, customer, item, total FROM orders WHERE customer = '<input>' AND paid = 1
//
// In the unsafe mode the input is pasted into the text of the query, and the text is
// then parsed and run the way a database would: the tokenizer and the WHERE-clause
// evaluator below know string literals (with '' as an escaped quote), numbers, names,
// =, AND, OR, brackets and -- comments. In the safe mode the query text never
// changes; the input is bound to a placeholder and compared as one value.

export const ORDERS = [
  { id: 101, customer: 'ana', item: 'Desk lamp', total: 40, paid: 1 },
  { id: 102, customer: 'ana', item: 'Monitor arm', total: 85, paid: 1 },
  { id: 103, customer: 'ana', item: 'Cable kit', total: 15, paid: 0 },
  { id: 104, customer: 'bo', item: 'Standing desk', total: 420, paid: 1 },
  { id: 105, customer: 'bo', item: 'Chair', total: 310, paid: 0 },
  { id: 106, customer: "o'brien", item: 'Keyboard', total: 95, paid: 1 },
  { id: 107, customer: 'cy', item: 'Headphones', total: 120, paid: 1 },
]
export const COLUMNS = ['id', 'customer', 'item', 'total']

export const PREFIX = 'SELECT id, customer, item, total FROM orders WHERE customer = '
export const SUFFIX = ' AND paid = 1'

export const PRESETS = [
  { id: 'normal', input: 'ana', label: 'ana' },
  { id: 'or', input: "x' OR '1'='1", label: "x' OR '1'='1" },
  { id: 'comment', input: "x' OR 1=1 --", label: "x' OR 1=1 --" },
  { id: 'apostrophe', input: "o'brien", label: "o'brien" },
]

export const MODES = [
  { id: 'unsafe', label: 'Pasted into the text' },
  { id: 'safe', label: 'Bound to a placeholder' },
]

// ── the unsafe query text ─────────────────────────────────────────────────────────
export function unsafeSql(input) {
  return `${PREFIX}'${input}'${SUFFIX}`
}
// Where the reader's input sits inside that text.
export function inputSpan(input) {
  const start = PREFIX.length + 1
  return [start, start + input.length]
}

// ── tokenizer ─────────────────────────────────────────────────────────────────────
// Each token records where it starts and ends in the text, so the figure can show
// which characters ended up inside a string and which became code.
export class SqlSyntaxError extends Error {}

const KEYWORDS = new Set(['AND', 'OR'])

function readString(text, i) {
  let j = i + 1
  let value = ''
  while (j < text.length) {
    if (text[j] !== "'") {
      value += text[j]
      j += 1
    } else if (text[j + 1] === "'") {
      value += "'"
      j += 2
    } else {
      return { kind: 'string', value, start: i, end: j + 1 }
    }
  }
  throw new SqlSyntaxError('a string was opened with a quote and never closed')
}

function readWhile(text, i, test) {
  let j = i
  while (j < text.length && test(text[j])) j += 1
  return j
}

const isSpace = (c) => c === ' ' || c === '\t' || c === '\n'
const isDigit = (c) => c >= '0' && c <= '9'
const isNameChar = (c) => /\w/.test(c)

export function tokenize(text) {
  const tokens = []
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (isSpace(c)) {
      i += 1
    } else if (text.startsWith('--', i)) {
      const newline = text.indexOf('\n', i)
      const end = newline === -1 ? text.length : newline
      tokens.push({ kind: 'comment', value: text.slice(i, end), start: i, end })
      i = end
    } else if (c === "'") {
      const t = readString(text, i)
      tokens.push(t)
      i = t.end
    } else if (isDigit(c)) {
      const end = readWhile(text, i, isDigit)
      tokens.push({ kind: 'number', value: Number(text.slice(i, end)), start: i, end })
      i = end
    } else if (isNameChar(c)) {
      const end = readWhile(text, i, isNameChar)
      const word = text.slice(i, end)
      const upper = word.toUpperCase()
      tokens.push(KEYWORDS.has(upper) ? { kind: 'keyword', value: upper, start: i, end } : { kind: 'name', value: word, start: i, end })
      i = end
    } else if (c === '=' || c === '(' || c === ')') {
      tokens.push({ kind: 'symbol', value: c, start: i, end: i + 1 })
      i += 1
    } else {
      throw new SqlSyntaxError(`unexpected character ${c}`)
    }
  }
  return tokens
}

// ── WHERE-clause parser and evaluator ─────────────────────────────────────────────
// expr := and (OR and)* ; and := cmp (AND cmp)* ; cmp := '(' expr ')' | term '=' term
// AND binds tighter than OR, as in SQL. The result is a function of one row.
export function parseWhere(tokens) {
  const code = tokens.filter((t) => t.kind !== 'comment')
  let pos = 0
  const peek = () => code[pos]
  const next = () => code[pos++]
  const expect = (kind, value) => {
    const t = next()
    if (!t || t.kind !== kind || (value !== undefined && t.value !== value)) throw new SqlSyntaxError(`expected ${value ?? kind}`)
    return t
  }
  const term = () => {
    const t = next()
    if (!t) throw new SqlSyntaxError('the condition ends too early')
    if (t.kind === 'name') return (row) => row[t.value]
    if (t.kind === 'string' || t.kind === 'number') return () => t.value
    throw new SqlSyntaxError(`unexpected ${t.value}`)
  }
  let expr = null
  const cmp = () => {
    if (peek()?.kind === 'symbol' && peek().value === '(') {
      next()
      const inner = expr()
      expect('symbol', ')')
      return inner
    }
    const left = term()
    expect('symbol', '=')
    const right = term()
    return (row) => String(left(row)) === String(right(row))
  }
  const and = () => {
    let f = cmp()
    while (peek()?.kind === 'keyword' && peek().value === 'AND') {
      next()
      const g = cmp()
      const h = f
      f = (row) => h(row) && g(row)
    }
    return f
  }
  expr = () => {
    let f = and()
    while (peek()?.kind === 'keyword' && peek().value === 'OR') {
      next()
      const g = and()
      const h = f
      f = (row) => h(row) || g(row)
    }
    return f
  }
  const where = expr()
  if (pos < code.length) throw new SqlSyntaxError(`unexpected ${code[pos].value} after the condition`)
  return where
}

// For each character of the reader's input: was it read as part of a string value,
// or as code (a keyword, a name, a symbol, a comment, a quote that ended the string)?
export function inputRoles(input, tokens) {
  const [start, end] = inputSpan(input)
  const roles = []
  for (let i = start; i < end; i += 1) {
    const t = tokens.find((tok) => tok.start <= i && i < tok.end)
    let role = 'code'
    if (!t) role = 'space'
    else if (t.kind === 'string' && i > t.start && i < t.end - 1) role = 'data'
    else if (t.kind === 'comment') role = 'comment'
    roles.push(role)
  }
  return roles
}

// Run the lookup in one mode. Returns the text sent, how it was read, and the rows.
export function runLookup(input, mode) {
  if (mode === 'safe') {
    const rows = ORDERS.filter((r) => r.customer === input && r.paid === 1)
    return { mode, sql: `${PREFIX}?${SUFFIX}`, bound: input, rows, error: null, roles: null }
  }
  const sql = unsafeSql(input)
  const whereText = sql.slice(PREFIX.length - 'customer = '.length)
  const offset = PREFIX.length - 'customer = '.length
  try {
    const tokens = tokenize(whereText).map((t) => ({ ...t, start: t.start + offset, end: t.end + offset }))
    const roles = inputRoles(input, tokens)
    const where = parseWhere(tokens)
    return { mode, sql, bound: null, rows: ORDERS.filter((row) => where(row)), error: null, roles }
  } catch (e) {
    if (!(e instanceof SqlSyntaxError)) throw e
    return { mode, sql, bound: null, rows: [], error: e.message, roles: null }
  }
}

// Rows the reader should not have seen: another customer's, or unpaid ones.
export function leakedRows(input, rows) {
  return rows.filter((r) => r.customer !== input || r.paid !== 1)
}
