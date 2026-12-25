// Git names every object with the SHA-1 checksum of a short header and its
// content (Pro Git, "Git Objects"). This file builds the three kinds of object
// that a commit needs, so the ids in the figure are the ones Git itself gives.

const AUTHOR = 'Ada <ada@example.com>'
const encoder = new TextEncoder()

function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const rotate = (x, n) => (x << n) | (x >>> (32 - n))

function mix(round, b, c, d) {
  if (round < 20) return ((b & c) | (~b & d)) + 0x5a827999
  if (round < 40) return (b ^ c ^ d) + 0x6ed9eba1
  if (round < 60) return ((b & c) | (b & d) | (c & d)) + 0x8f1bbcdc
  return (b ^ c ^ d) + 0xca62c1d6
}

export function sha1(bytes) {
  const size = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(size)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(size - 4, bytes.length * 8)

  let sum = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]
  const w = new Int32Array(80)
  for (let block = 0; block < size; block += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getInt32(block + i * 4)
    for (let i = 16; i < 80; i += 1) w[i] = rotate(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1)
    let [a, b, c, d, e] = sum
    for (let i = 0; i < 80; i += 1) {
      const next = (rotate(a, 5) + mix(i, b, c, d) + e + w[i]) | 0
      e = d
      d = c
      c = rotate(b, 30)
      b = a
      a = next
    }
    sum = [a, b, c, d, e].map((x, i) => (x + sum[i]) >>> 0)
  }
  return sum.map((x) => x.toString(16).padStart(8, '0')).join('')
}

const objectId = (type, body) => sha1(join([encoder.encode(`${type} ${body.length}\0`), body]))
const rawId = (id) => Uint8Array.from(id.match(/../g), (pair) => Number.parseInt(pair, 16))

const blobId = (text) => objectId('blob', encoder.encode(text))

function treeId(files) {
  const names = Object.keys(files).sort((a, b) => (a < b ? -1 : 1))
  return objectId('tree', join(names.flatMap((name) => [encoder.encode(`100644 ${name}\0`), rawId(blobId(files[name]))])))
}

export function commitId({ files, parents, authored, committed, message }) {
  const lines = [
    `tree ${treeId(files)}`,
    ...parents.map((p) => `parent ${p}`),
    `author ${AUTHOR} ${authored} +0000`,
    `committer ${AUTHOR} ${committed} +0000`,
    '',
    `${message}\n`,
  ]
  return objectId('commit', encoder.encode(lines.join('\n')))
}
