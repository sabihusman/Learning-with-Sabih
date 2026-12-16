// A Java HashSet of Point objects, modelled closely enough to show why equals and
// hashCode must agree. A HashSet stores its elements in a HashMap: hashCode picks the
// bucket, and equals is checked only against the elements already in that bucket.
//
// Three versions of the Point class:
//   'none'   overrides neither method: equals is identity (==), hashCode is the
//            object's identity hash.
//   'equals' overrides equals to compare x and y, but not hashCode.
//   'both'   overrides both: hashCode is Objects.hash(x, y).
//
// Identity hash codes in real Java differ from run to run. The ones below are fixed
// so that every run of the figure is the same.

export const BUCKETS = 16 // HashSet's default capacity

export const VERSIONS = [
  { id: 'none', label: 'no overrides' },
  { id: 'equals', label: 'equals only' },
  { id: 'both', label: 'equals and hashCode' },
]

// Made-up identity hash codes for the objects the script creates, by name.
export const IDENTITY = { a: 460141958, b: 1163157884, probe: 1956725890 }

// Objects.hash(x, y) = 31 * (31 * 1 + x) + y
export const valueHash = (x, y) => 31 * (31 + x) + y

// HashMap spreads the high bits into the low ones, then masks to the table size.
export const bucketOf = (h) => ((h ^ (h >>> 16)) & (BUCKETS - 1)) >>> 0

export function hashOf(version, obj) {
  return version === 'both' ? valueHash(obj.x, obj.y) : IDENTITY[obj.name]
}

export function equal(version, p, q) {
  if (version === 'none') return p.name === q.name
  return p.x === q.x && p.y === q.y
}

// The script the figure steps through.
export const SCRIPT = [
  { op: 'new', name: 'a', x: 1, y: 2, code: 'Point a = new Point(1, 2);' },
  { op: 'add', name: 'a', code: 'set.add(a);' },
  { op: 'new', name: 'b', x: 1, y: 2, code: 'Point b = new Point(1, 2);' },
  { op: 'add', name: 'b', code: 'set.add(b);' },
  { op: 'contains', name: 'probe', x: 1, y: 2, code: 'set.contains(new Point(1, 2));' },
  { op: 'set', name: 'a', field: 'x', value: 5, code: 'a.x = 5;' },
  { op: 'contains', name: 'a', code: 'set.contains(a);' },
]

export function initial() {
  return { objects: {}, buckets: Array.from({ length: BUCKETS }, () => []), last: null }
}

// Look for obj in the set: compute its bucket, then compare with equals there.
function find(state, version, obj) {
  const h = hashOf(version, obj)
  const bucket = bucketOf(h)
  const match = state.buckets[bucket].find((name) => equal(version, state.objects[name], obj))
  return { hash: h, bucket, match: match ?? null }
}

// Apply one script line. Returns a new state; the input is not changed.
export function apply(state, version, line) {
  const objects = { ...state.objects }
  const buckets = state.buckets.map((b) => [...b])
  const s = { objects, buckets, last: null }
  if (line.op === 'new') {
    objects[line.name] = { name: line.name, x: line.x, y: line.y }
    s.last = { line }
    return s
  }
  if (line.op === 'set') {
    objects[line.name] = { ...objects[line.name], [line.field]: line.value }
    s.last = { line }
    return s
  }
  const obj = line.op === 'contains' && line.x !== undefined ? { name: line.name, x: line.x, y: line.y } : objects[line.name]
  const f = find(s, version, obj)
  if (line.op === 'add') {
    const added = f.match === null
    if (added) buckets[f.bucket].push(line.name)
    s.last = { line, ...f, result: added }
    return s
  }
  s.last = { line, ...f, result: f.match !== null }
  return s
}

export function run(version, steps = SCRIPT.length) {
  const frames = [initial()]
  for (let i = 0; i < steps; i += 1) frames.push(apply(frames[frames.length - 1], version, SCRIPT[i]))
  return frames
}

export const size = (state) => state.buckets.reduce((n, b) => n + b.length, 0)

// Where each stored object would be looked for now, given its current fields.
export const homeBucket = (state, version, name) => bucketOf(hashOf(version, state.objects[name]))
