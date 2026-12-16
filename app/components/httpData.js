// One HTTP request's life, and a small notes API that answers it. Everything the
// figure shows is computed here: the round trips a request needs before its first
// byte, and the server's response and new state for each method and target.
//
// Round trips: a new connection pays one for the DNS lookup (when the name is not
// cached), one for the TCP handshake and one for the TLS 1.3 handshake, then one for
// the request and its response. A reused connection pays only the last.

export const METHODS = ['GET', 'POST', 'PUT', 'DELETE']
export const TARGETS = ['/notes', '/notes/1', '/notes/2', '/notes/3', '/notes/7', '/old-notes']
export const NEW_TEXT = 'Water the plants'

export function initialServer() {
  return { notes: { 1: 'Buy milk', 2: 'Call the dentist' }, nextId: 3 }
}

export function initialClient() {
  return { dnsCached: false, connectionOpen: false }
}

// The phases a request goes through, given what the client already has.
export function phases(client) {
  const out = []
  if (!client.connectionOpen) {
    if (!client.dnsCached) out.push({ id: 'dns', label: 'DNS lookup', roundTrips: 1 })
    out.push({ id: 'tcp', label: 'TCP handshake', roundTrips: 1 })
    out.push({ id: 'tls', label: 'TLS handshake', roundTrips: 1 })
  }
  out.push({ id: 'http', label: 'Request and response', roundTrips: 1 })
  return out
}

export const roundTrips = (client) => phases(client).reduce((s, p) => s + p.roundTrips, 0)

// The request as it would be written on the wire (HTTP/1.1 form, trimmed).
export function requestText(method, target) {
  const lines = [`${method} ${target} HTTP/1.1`, 'Host: api.example.com']
  if (method === 'POST' || method === 'PUT') {
    lines.push('Content-Type: application/json', '', JSON.stringify({ text: NEW_TEXT }))
  }
  return lines.join('\n')
}

const REASONS = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  301: 'Moved Permanently',
  404: 'Not Found',
  405: 'Method Not Allowed',
  500: 'Internal Server Error',
}
export const reason = (status) => REASONS[status]

const idOf = (target) => {
  const m = /^\/notes\/(\d+)$/.exec(target)
  return m ? Number(m[1]) : null
}

const list = (notes) =>
  Object.keys(notes)
    .map(Number)
    .sort((a, b) => a - b)
    .map((id) => ({ id, text: notes[id] }))

// The server's answer. Returns the response and the server's state afterwards; the
// input state is never changed.
export function handle(server, method, target, { fault = false } = {}) {
  const notes = { ...server.notes }
  let nextId = server.nextId
  const res = (status, headers = {}, body = null) => ({ response: { status, reason: REASONS[status], headers, body }, server: { notes, nextId } })

  if (fault) return res(500)
  if (target === '/old-notes') return res(301, { Location: '/notes' })

  if (target === '/notes') {
    if (method === 'GET') return res(200, { 'Content-Type': 'application/json' }, list(notes))
    if (method === 'POST') {
      const id = nextId
      notes[id] = NEW_TEXT
      nextId += 1
      return res(201, { Location: `/notes/${id}`, 'Content-Type': 'application/json' }, { id, text: NEW_TEXT })
    }
    return res(405, { Allow: 'GET, POST' })
  }

  const id = idOf(target)
  if (id === null) return res(404)
  if (method === 'POST') return res(405, { Allow: 'GET, PUT, DELETE' })
  if (!(id in notes)) return res(404)
  if (method === 'GET') return res(200, { 'Content-Type': 'application/json' }, { id, text: notes[id] })
  if (method === 'PUT') {
    notes[id] = NEW_TEXT
    return res(200, { 'Content-Type': 'application/json' }, { id, text: NEW_TEXT })
  }
  delete notes[id]
  return res(204)
}

export const statusClass = (status) => `${Math.floor(status / 100)}xx`

// Safe methods do not change the server; idempotent ones have the same effect on the
// server whether sent once or many times (RFC 9110, sections 9.2.1 and 9.2.2).
export const SAFE = { GET: true, POST: false, PUT: false, DELETE: false }
export const IDEMPOTENT = { GET: true, POST: false, PUT: true, DELETE: true }
