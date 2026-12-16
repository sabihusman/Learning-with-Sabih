// A tiny model of Java's compile-time check and run-time behaviour for lists, enough
// to show what generics catch and when. Each scenario is a few statements; check()
// runs the compiler's rules over all of them first, and only if nothing is an error
// does execute() run them in order, with the values each list really holds.
//
// Types: 'String', 'Integer', 'Double', 'Number', 'Object'. A list type is
// { raw: true } for a raw List, or { elem: T } for List<T>.

const SUPER = { String: 'Object', Integer: 'Number', Double: 'Number', Number: 'Object', Object: null }

export function isSubtype(a, b) {
  for (let t = a; t; t = SUPER[t]) if (t === b) return true
  return false
}

const show = (lt) => (lt.raw ? 'List' : `List<${lt.elem}>`)
const lit = (v) => (typeof v === 'string' ? `"${v}"` : String(v))
const typeOfValue = (v) => (typeof v === 'string' ? 'String' : Number.isInteger(v) ? 'Integer' : 'Double')

// Statement kinds:
//   { kind: 'decl', name, type }                      List<..> name = new ArrayList<>();
//   { kind: 'add', name, value }                       name.add(value);
//   { kind: 'get', into, as, name, index, cast }       as into = [(cast)] name.get(index);
//   { kind: 'alias', name, type, from }                List<..> name = from;
//   { kind: 'sameClass', a, b }                        a.getClass() == b.getClass()
export function code(st) {
  switch (st.kind) {
    case 'decl':
      return `${show(st.type)} ${st.name} = new ArrayList${st.type.raw ? '' : '<>'}();`
    case 'add':
      return `${st.name}.add(${lit(st.value)});`
    case 'get':
      return `${st.as} ${st.into} = ${st.cast ? `(${st.cast}) ` : ''}${st.name}.get(${st.index});`
    case 'alias':
      return `${show(st.type)} ${st.name} = ${st.from};`
    case 'sameClass':
      return `${st.a}.getClass() == ${st.b}.getClass()`
    default:
      return ''
  }
}

// The compiler's view: one verdict per statement.
export function check(statements) {
  const vars = {}
  return statements.map((st) => {
    if (st.kind === 'decl') {
      vars[st.name] = st.type
      return { level: 'ok' }
    }
    if (st.kind === 'alias') {
      const from = vars[st.from]
      vars[st.name] = st.type
      if (from.raw || st.type.raw || from.elem === st.type.elem) return { level: 'ok' }
      return { level: 'error', message: `incompatible types: ${show(from)} cannot be converted to ${show(st.type)}` }
    }
    const lt = vars[st.name ?? st.a]
    if (st.kind === 'add') {
      if (lt.raw) return { level: 'warning', message: 'unchecked call to add(E) as a member of the raw type List' }
      const vt = typeOfValue(st.value)
      if (isSubtype(vt, lt.elem)) return { level: 'ok' }
      const literal = typeof st.value === 'string' ? 'String' : Number.isInteger(st.value) ? 'int' : 'double'
      return { level: 'error', message: `incompatible types: ${literal} cannot be converted to ${lt.elem}` }
    }
    if (st.kind === 'get') {
      const produced = lt.raw ? 'Object' : lt.elem
      const after = st.cast ?? produced
      if (!isSubtype(after, st.as)) return { level: 'error', message: `incompatible types: ${produced} cannot be converted to ${st.as}` }
      return { level: 'ok' }
    }
    return { level: 'ok' } // sameClass
  })
}

// The run-time view, only reached when check() found no error. Generic types are
// erased: every list is a plain ArrayList of objects, and a cast is checked against
// the value's real class.
export function execute(statements) {
  const lists = {}
  const out = []
  for (const st of statements) {
    if (st.kind === 'decl') {
      lists[st.name] = []
      out.push({ ok: true })
    } else if (st.kind === 'alias') {
      lists[st.name] = lists[st.from]
      out.push({ ok: true })
    } else if (st.kind === 'add') {
      lists[st.name].push(st.value)
      out.push({ ok: true, note: `${st.name} now holds [${lists[st.name].map(lit).join(', ')}]` })
    } else if (st.kind === 'get') {
      const v = lists[st.name][st.index]
      const actual = typeOfValue(v)
      const target = st.cast ?? st.as
      if (!isSubtype(actual, target)) {
        out.push({ ok: false, note: `ClassCastException: class java.lang.${actual} cannot be cast to class java.lang.${target}` })
        break
      }
      out.push({ ok: true, note: `${st.into} = ${lit(v)}` })
    } else {
      out.push({ ok: true, note: 'true: both are java.util.ArrayList at run time' })
    }
  }
  return out
}

const decl = (name, type) => ({ kind: 'decl', name, type })

export const SCENARIOS = [
  {
    id: 'raw',
    label: 'raw List',
    statements: [
      decl('names', { raw: true }),
      { kind: 'add', name: 'names', value: 'Ada' },
      { kind: 'add', name: 'names', value: 42 },
      { kind: 'get', into: 's', as: 'String', name: 'names', index: 1, cast: 'String' },
    ],
  },
  {
    id: 'typed',
    label: 'List<String>',
    statements: [
      decl('names', { elem: 'String' }),
      { kind: 'add', name: 'names', value: 'Ada' },
      { kind: 'add', name: 'names', value: 42 },
      { kind: 'get', into: 's', as: 'String', name: 'names', index: 1 },
    ],
  },
  {
    id: 'fixed',
    label: 'List<String>, fixed',
    statements: [
      decl('names', { elem: 'String' }),
      { kind: 'add', name: 'names', value: 'Ada' },
      { kind: 'add', name: 'names', value: 'Grace' },
      { kind: 'get', into: 's', as: 'String', name: 'names', index: 1 },
    ],
  },
  {
    id: 'invariant',
    label: 'List<Integer> as List<Number>',
    statements: [
      decl('ints', { elem: 'Integer' }),
      { kind: 'alias', name: 'nums', type: { elem: 'Number' }, from: 'ints' },
      { kind: 'add', name: 'nums', value: 3.14 },
      { kind: 'get', into: 'i', as: 'Integer', name: 'ints', index: 0 },
    ],
  },
  {
    id: 'erasure',
    label: 'erasure',
    statements: [decl('names', { elem: 'String' }), decl('ints', { elem: 'Integer' }), { kind: 'sameClass', a: 'names', b: 'ints' }],
  },
]

// The whole story for one scenario: compile verdicts, then the run if it compiles.
export function outcome(scenario) {
  const verdicts = check(scenario.statements)
  const firstError = verdicts.findIndex((v) => v.level === 'error')
  const warnings = verdicts.filter((v) => v.level === 'warning').length
  if (firstError >= 0) return { verdicts, compiled: false, firstError, warnings, run: [] }
  const run = execute(scenario.statements)
  const crash = run.findIndex((r) => !r.ok)
  return { verdicts, compiled: true, firstError: -1, warnings, run, crash }
}
