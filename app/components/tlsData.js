// A TLS 1.3 handshake (RFC 9846, section 2) in small numbers, as pure functions.
// The key exchange, the key derivation, the signatures and the message tags are all
// worked out here, and so is every check the browser makes. The runs only say who
// interferes and how. The numbers are tiny and the hash is a simple one, so this is
// for learning and gives no security at all.

export const SITE = 'shop.example'
export const CA_NAME = 'Demo CA'

// Diffie-Hellman: everyone may know these two numbers.
export const P = 467
export const G = 2
export const SECRETS = { browser: 153, shop: 197, mallory: 301 }

// Exact for moduli below about 94 million, since m * m must stay under 2^53.
export function powMod(base, exponent, m) {
  let result = 1
  let b = base % m
  for (let e = exponent; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result = (result * b) % m
    b = (b * b) % m
  }
  return result
}

export const shareOf = (secret) => powMod(G, secret, P)
export const sharedNumber = (theirShare, mySecret) => powMod(theirShare, mySecret, P)

// FNV-1a, a 32-bit hash that is fine for a demo and useless for security.
function hashNumber(text) {
  let h = 0x811c9dc5
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193)
  return h >>> 0
}
const hex = (n, width) => n.toString(16).padStart(width, '0')
export const digest = (text) => hex(hashNumber(text), 8)

// Textbook RSA signatures over that hash.
const E = 17
function signer(p, q) {
  const phi = (p - 1) * (q - 1)
  let k = 1
  while ((k * phi + 1) % E !== 0) k += 1
  return { publicKey: p * q, privateKey: (k * phi + 1) / E }
}
export const KEYS = { ca: signer(7919, 7907), shop: signer(7877, 7901), mallory: signer(7873, 7883) }

export const sign = (text, keys) => powMod(hashNumber(text) % keys.publicKey, keys.privateKey, keys.publicKey)
export const verify = (text, signature, publicKey) => powMod(signature, E, publicKey) === hashNumber(text) % publicKey

const certBody = (cert) => `${cert.name}|${cert.publicKey}|${CA_NAME}`
export function issue(name, publicKey, signingKeys) {
  const cert = { name, publicKey }
  return { ...cert, signature: sign(certBody(cert), signingKeys) }
}

// Encryption with a tag: change the ciphertext or use another key and it will not open.
const keyByte = (key, n, i) => hashNumber(`${key}|${n}|${i}`) % 256
const tagOf = (key, n, body) => digest(`tag|${key}|${n}|${body}`)
export function seal(key, n, text) {
  const body = Array.from(text, (ch, i) => hex(ch.codePointAt(0) ^ keyByte(key, n, i), 2)).join('')
  return { body, tag: tagOf(key, n, body) }
}
export function unseal(key, n, { body, tag }) {
  if (tagOf(key, n, body) !== tag) return null
  const bytes = body.match(/../g) ?? []
  return bytes.map((pair, i) => String.fromCodePoint(Number.parseInt(pair, 16) ^ keyByte(key, n, i))).join('')
}

// Section 7.1: keys come from the shared number and from every message so far.
export const keyFrom = (label, shared, transcript) => digest(`${label}|${shared}|${transcript.join('|')}`)

export const CHECKS = [
  { id: 'tag', label: 'The message opens with the shared key, unchanged' },
  { id: 'ca', label: 'A trusted CA signed the certificate' },
  { id: 'name', label: `The certificate is for ${SITE}` },
  { id: 'key', label: 'The sender holds the private key for that certificate' },
  { id: 'finished', label: 'Both sides saw the same handshake' },
]

const MALLORY = 'Mallory'
const SHOP = 'Server'

export const RUNS = [
  { id: 'clean', label: 'No attack', peer: SHOP },
  { id: 'changed', label: 'Message changed', peer: SHOP, changesShare: true },
  { id: 'forged', label: 'Fake certificate', peer: MALLORY },
  { id: 'other', label: 'Wrong name', peer: MALLORY },
  { id: 'copied', label: 'Copied certificate', peer: MALLORY },
]

const SHOP_CERT = issue(SITE, KEYS.shop.publicKey, KEYS.ca)
const CERTS = {
  clean: SHOP_CERT,
  changed: SHOP_CERT,
  forged: issue(SITE, KEYS.mallory.publicKey, KEYS.mallory),
  other: issue('mallory.example', KEYS.mallory.publicKey, KEYS.ca),
  copied: SHOP_CERT,
}

const helloText = (share) => `number ${share}, site ${SITE}`
const replyText = (share) => `number ${share}`
const certText = (c) => `name ${c.name}, public key ${c.publicKey}, CA signature ${c.signature}`

// What the sender puts in CertificateVerify: a signature over its own transcript.
// In the copied run Mallory has no key for the shop's certificate, so the best
// available signature is the one the real shop made in Mallory's own connection to it.
function handshakeSignature(runId, transcript) {
  if (runId === 'copied') {
    const other = [helloText(shareOf(SECRETS.mallory)), replyText(shareOf(SECRETS.shop)), certText(SHOP_CERT)]
    return sign(other.join('|'), KEYS.shop)
  }
  const keys = runId === 'clean' || runId === 'changed' ? KEYS.shop : KEYS.mallory
  return sign(transcript.join('|'), keys)
}

const START = {
  messages: [],
  checks: {},
  browser: { secret: null, share: null, shared: null },
  peer: { secret: null, share: null, shared: null },
  requests: 0,
  outcome: 'open',
}

// Runs one handshake to its end and returns a frame after each message.
export function framesOf(run) {
  const isMallory = run.peer === MALLORY
  const secret = { browser: SECRETS.browser, peer: isMallory ? SECRETS.mallory : SECRETS.shop }
  const share = { browser: shareOf(secret.browser), peer: shareOf(secret.peer) }
  const frames = [{ ...START, id: 'start' }]
  const last = () => frames.at(-1)
  const push = (id, change) => frames.push({ ...last(), ...change, id })
  const add = (message) => [...last().messages, message]

  // Two readable messages: each side's half of the key exchange.
  const hello = helloText(share.browser)
  push('hello', {
    messages: add({ id: 'hello', from: 'browser', name: 'ClientHello', text: hello, sealed: null }),
    browser: { secret: secret.browser, share: share.browser, shared: null },
  })
  const arrives = run.changesShare ? share.peer + 1 : share.peer
  const shared = { browser: sharedNumber(arrives, secret.browser), peer: sharedNumber(share.browser, secret.peer) }
  push('reply', {
    messages: add({ id: 'reply', from: 'peer', name: 'ServerHello', text: replyText(arrives), sent: run.changesShare ? replyText(share.peer) : null, sealed: null }),
    browser: { ...last().browser, shared: shared.browser },
    peer: { secret: secret.peer, share: share.peer, shared: shared.peer },
  })

  // Each side keeps its own transcript of what it sent and received.
  const seen = { browser: [hello, replyText(arrives)], peer: [hello, replyText(share.peer)] }
  const key = { browser: keyFrom('handshake', shared.browser, seen.browser), peer: keyFrom('handshake', shared.peer, seen.peer) }

  // One encrypted message from the server side; `check` returns the browser's verdicts.
  const receive = (id, name, text, check) => {
    const n = last().messages.length
    const sealed = seal(key.peer, n, text)
    const opened = unseal(key.browser, n, sealed)
    const verdicts = opened === null ? { tag: false } : { tag: true, ...check(opened) }
    const failed = Object.keys(verdicts).find((c) => !verdicts[c]) ?? null
    push(id, {
      messages: add({ id, from: 'peer', name, text, sealed, opened: opened !== null }),
      checks: { ...last().checks, ...verdicts },
      outcome: failed ? 'stopped' : 'open',
      failed,
    })
    seen.peer.push(text)
    seen.browser.push(text)
    return failed === null
  }

  const cert = CERTS[run.id]
  const certOk = receive('certificate', 'Certificate', certText(cert), () => {
    const ca = verify(certBody(cert), cert.signature, KEYS.ca.publicKey)
    return ca ? { ca, name: cert.name === SITE } : { ca }
  })
  if (!certOk) return frames

  const signature = handshakeSignature(run.id, seen.peer)
  const signedOk = receive('verify', 'CertificateVerify', `handshake signature ${signature}`, () => ({
    key: verify(seen.browser.join('|'), signature, cert.publicKey),
  }))
  if (!signedOk) return frames

  const code = keyFrom('finished', shared.peer, seen.peer)
  const finishedOk = receive('finished', 'Finished', `handshake code ${code}`, () => ({
    finished: code === keyFrom('finished', shared.browser, seen.browser),
  }))
  if (!finishedOk) return frames

  // The browser has checked everything, so it answers and may now send data.
  const dataKey = keyFrom('data', shared.browser, seen.browser)
  const reply = keyFrom('finished', shared.browser, seen.browser)
  const send = (id, from, name, text, sealKey, change = {}) => {
    const sealed = seal(sealKey, last().messages.length, text)
    push(id, { messages: add({ id, from, name, text, sealed, opened: true }), ...change })
  }
  send('browser-finished', 'browser', 'Finished', `handshake code ${reply}`, key.browser, { outcome: 'secure' })
  send('request', 'browser', 'Request', 'GET /cart', dataKey, { requests: 1 })
  send('response', 'peer', 'Response', '200 OK, 2 items', dataKey)
  return frames
}

const FAILED = {
  tag: 'The browser cannot open the Certificate message: the two sides have different keys. It closes the connection.',
  ca: `The certificate says ${SITE}, but the CA's public key does not match its signature. The browser closes the connection.`,
  name: `The CA really signed this certificate, but for mallory.example, not ${SITE}. The browser closes the connection.`,
  key: "The certificate is genuine, but this signature was made for a different handshake. Mallory cannot make the right one. The browser closes the connection.",
}

const NOTES = {
  start: 'The connection is open. Nothing is secret yet, and the browser does not know who is at the other end.',
  hello: 'The browser picks a secret number, keeps it, and sends the number it gives.',
  certificate: 'The first encrypted message. The certificate is signed by the CA and names the right site. Certificates are public, so this is not proof yet.',
  verify: 'The signature covers this handshake and matches the key in the certificate. The sender is the real server.',
  finished: "The server's code matches the browser's own: both saw the same messages, with nothing changed on the way.",
  'browser-finished': 'The browser sends its own code. The handshake is complete.',
  request: 'Only now does the browser send its request. A listener sees scrambled bytes.',
  response: 'The answer comes back under the same protection.',
}

export function noteFor(run, frame) {
  if (frame.failed) return FAILED[frame.failed]
  if (frame.id === 'start' && run.peer === MALLORY) return `Mallory sits between the browser and the real server, and answers as ${SITE}.`
  if (frame.id !== 'reply') return NOTES[frame.id]
  const { browser, peer } = frame
  if (browser.shared !== peer.shared) return `Someone changed the server's number on the way. The browser now gets ${browser.shared} and the server ${peer.shared}.`
  return `${run.peer === MALLORY ? 'Mallory' : 'The server'} replies with a number too. Both sides now get ${browser.shared}, which was never sent.`
}
