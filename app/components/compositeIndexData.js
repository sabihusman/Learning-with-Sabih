// A composite index on (last_name, first_name): its entries are sorted by last name,
// and by first name only within one last name. Whether a query can use it depends on
// whether the query constrains the leading column.

const PEOPLE = [
  { id: 1, last: 'Patel', first: 'Dev' },
  { id: 2, last: 'Khan', first: 'Sara' },
  { id: 3, last: 'Ahmed', first: 'Sara' },
  { id: 4, last: 'Smith', first: 'Zoe' },
  { id: 5, last: 'Khan', first: 'Ali' },
  { id: 6, last: 'Patel', first: 'Nina' },
  { id: 7, last: 'Ahmed', first: 'Omar' },
  { id: 8, last: 'Lopez', first: 'Ana' },
  { id: 9, last: 'Khan', first: 'Bilal' },
  { id: 10, last: 'Singh', first: 'Raj' },
  { id: 11, last: 'Chen', first: 'Li' },
  { id: 12, last: 'Lopez', first: 'Sara' },
]

const byName = (a, b) => a.last.localeCompare(b.last, 'en') || a.first.localeCompare(b.first, 'en')

// The index entries, in index order.
export const ENTRIES = [...PEOPLE].sort(byName)

export const QUERIES = [
  { id: 'last', label: "last_name = 'Khan'", where: "last_name = 'Khan'", last: (v) => v === 'Khan' },
  { id: 'both', label: "last_name = 'Khan' AND first_name = 'Sara'", where: "last_name = 'Khan' AND first_name = 'Sara'", last: (v) => v === 'Khan', first: (v) => v === 'Sara' },
  { id: 'first', label: "first_name = 'Sara'", where: "first_name = 'Sara'", first: (v) => v === 'Sara' },
  { id: 'range', label: "last_name >= 'P'", where: "last_name >= 'P'", last: (v) => v >= 'P' },
]
export const queryById = (id) => QUERIES.find((q) => q.id === id)

const matches = (entry, q) => (!q.last || q.last(entry.last)) && (!q.first || q.first(entry.first))

// Run a query against the index. If it constrains the leading column, the matching
// entries sit together, so the lookup jumps to the first and reads until one fails the
// leading-column test. If it does not, the matches can be anywhere, and every entry
// has to be read.
export function runQuery(q) {
  const matched = ENTRIES.map((e, pos) => (matches(e, q) ? pos : -1)).filter((pos) => pos >= 0)
  const canJump = Boolean(q.last)
  let read
  if (canJump) {
    const inLeading = ENTRIES.map((e, pos) => (q.last(e.last) ? pos : -1)).filter((pos) => pos >= 0)
    const start = inLeading[0]
    // within the leading-column block, a first-name test narrows the start further
    const from = q.first ? matched[0] : start
    const to = q.first ? matched[matched.length - 1] : inLeading[inLeading.length - 1]
    read = []
    for (let pos = from; pos <= Math.min(to + 1, ENTRIES.length - 1); pos += 1) read.push(pos)
  } else {
    read = ENTRIES.map((_, pos) => pos)
  }
  const contiguous = matched.every((pos, k) => k === 0 || pos === matched[k - 1] + 1)
  return { canJump, matched, read, contiguous }
}
