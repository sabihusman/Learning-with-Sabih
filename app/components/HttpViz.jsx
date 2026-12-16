'use client'

import { useState } from 'react'
import Figure from './Figure'
import { METHODS, TARGETS, handle, initialClient, initialServer, phases, requestText, statusClass } from './httpData'
import { ACCENT, BLUE, FADE, INK, MONO, OK, RULE } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './HttpViz.module.css'

const W = 360
const CLIENT_X = 46
const RESOLVER_X = 180
const SERVER_X = 314
const TOP = 34
const ROW = 40

function start(state) {
  return { ...state, plan: phases(state.client), t: 0, response: null }
}

function initial() {
  return start({ client: initialClient(), server: initialServer(), totalRT: 0, requests: 0, method: 'GET', target: '/notes', fault: false })
}

// Advance one phase. Finishing the last phase delivers the response and updates the
// server and the client (the name is now cached and the connection stays open).
function advance(s) {
  const base = s.response ? start(s) : s
  const t = base.t + 1
  const done = t === base.plan.length
  const next = { ...base, t, totalRT: base.totalRT + base.plan[t - 1].roundTrips }
  if (!done) return next
  const { response, server } = handle(base.server, base.method, base.target, { fault: base.fault })
  return { ...next, response, server, client: { dnsCached: true, connectionOpen: true }, requests: base.requests + 1 }
}

const responseText = (r) => {
  const lines = [`HTTP/1.1 ${r.status} ${r.reason}`, ...Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`)]
  if (r.body !== null) lines.push('', JSON.stringify(r.body))
  return lines.join('\n')
}

export default function HttpViz() {
  const [s, setS] = useState(initial)
  const { plan, t, response } = s
  const inFlight = t > 0 && !response
  const thisRT = plan.slice(0, t).reduce((a, p) => a + p.roundTrips, 0)
  const planRT = plan.reduce((a, p) => a + p.roundTrips, 0)

  const choose = (patch) => setS((v) => start({ ...v, ...patch }))

  let status
  if (response) {
    status = `${s.method} ${s.target}: ${response.status} ${response.reason}, after ${planRT} ${planRT === 1 ? 'round trip' : 'round trips'}. Step to send it again on the open connection, or pick another request.`
  } else if (t === 0) {
    status = `${s.method} ${s.target} is ready. ${planRT === 1 ? 'The connection is open, so it needs 1 round trip.' : `It needs ${planRT} round trips before the response arrives.`}`
  } else {
    status = `${plan[t - 1].label} done. ${plan.length - t} ${plan.length - t === 1 ? 'step' : 'steps'} to go.`
  }

  const controls = [
    { label: 'Step', onClick: () => setS(advance), variant: 'primary' },
    { label: 'Finish request', onClick: () => setS((v) => { let x = v.response ? start(v) : v; while (!x.response) x = advance(x); return x }) },
    { label: 'Close connection', onClick: () => setS((v) => start({ ...v, client: { ...v.client, connectionOpen: false } })), disabled: !s.client.connectionOpen || inFlight },
    { label: 'Reset', onClick: () => setS(initial()) },
  ]

  const ids = Object.keys(s.server.notes)
  const readouts = [
    { label: 'round trips, this request', value: `${thisRT} of ${planRT}` },
    { label: 'round trips in total', value: String(s.totalRT) },
    { label: 'requests answered', value: String(s.requests) },
    { label: 'status', value: response ? `${response.status} (${statusClass(response.status)})` : 'waiting' },
    { label: 'notes on the server', value: ids.length ? ids.join(', ') : 'none' },
  ]

  const H = TOP + plan.length * ROW + 8
  return (
    <Figure
      eyebrow="HTTP"
      title="One request, start to finish"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step GET /notes through its first life: four round trips. Step again to send it on the open connection: one. Then POST a note, GET /notes/3, DELETE /notes/2 twice, and try /old-notes and /notes/7. Last, switch on the server fault."
    >
      <div className={shared.group} role="group" aria-label="Method">
        <span className={shared.groupLabel}>method</span>
        {METHODS.map((m) => (
          <button key={m} type="button" className={shared.btn} aria-pressed={s.method === m} disabled={inFlight} onClick={() => choose({ method: m })}>
            {m}
          </button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Target">
        <span className={shared.groupLabel}>target</span>
        {TARGETS.map((x) => (
          <button key={x} type="button" className={shared.btn} aria-pressed={s.target === x} disabled={inFlight} onClick={() => choose({ target: x })}>
            {x}
          </button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Server">
        <span className={shared.groupLabel}>server</span>
        <button type="button" className={shared.btn} aria-pressed={s.fault} disabled={inFlight} onClick={() => choose({ fault: !s.fault })}>
          server fault
        </button>
      </div>

      <div className={shared.scroll}>
      <svg role="img" viewBox={`0 0 ${W} ${H}`} className={styles.timeline} aria-label={`Round trips for ${s.method} ${s.target}: ${plan.map((p) => p.label).join(', ')}. ${status}`}>
        <defs>
          <marker id="http-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={INK} />
          </marker>
          <marker id="http-arrow-faint" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={RULE} />
          </marker>
        </defs>
        {[
          ['client', CLIENT_X],
          ['DNS resolver', RESOLVER_X],
          ['server', SERVER_X],
        ].map(([name, x]) => (
          <g key={name}>
            <text x={x} y={14} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={FADE}>
              {name}
            </text>
            <line x1={x} x2={x} y1={20} y2={H - 4} stroke={RULE} strokeDasharray="3 3" />
          </g>
        ))}
        {plan.map((p, i) => {
          const y = TOP + i * ROW
          const far = p.id === 'dns' ? RESOLVER_X : SERVER_X
          const done = i < t
          const colour = done ? (p.id === 'http' ? (response && response.status >= 400 ? ACCENT : OK) : BLUE) : RULE
          const marker = done ? 'url(#http-arrow)' : 'url(#http-arrow-faint)'
          return (
            <g key={p.id} data-testid="phase" data-phase={p.id} data-done={done}>
              <line x1={CLIENT_X} y1={y + 4} x2={far - 2} y2={y + 14} stroke={colour} strokeWidth={done ? 2 : 1.2} markerEnd={marker} />
              <line x1={far} y1={y + 18} x2={CLIENT_X + 2} y2={y + 28} stroke={colour} strokeWidth={done ? 2 : 1.2} markerEnd={marker} />
              <text x={(CLIENT_X + far) / 2} y={y + 2} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={done ? INK : FADE}>
                {p.label}
              </text>
            </g>
          )
        })}
      </svg>
      </div>

      <div className={styles.messages}>
        <div>
          <div className={`${shared.groupLabel} ${styles.label}`}>request</div>
          <div className={styles.message} data-testid="request">
            {requestText(s.method, s.target)}
          </div>
        </div>
        <div>
          <div className={`${shared.groupLabel} ${styles.label}`}>response</div>
          <div className={styles.message} data-testid="response">
            {response ? responseText(response) : '(not yet)'}
          </div>
        </div>
      </div>
      <p className={shared.caption}>
        Each row is one round trip: out and back. A new connection first asks a DNS resolver for the server&apos;s address
        (assumed to have it cached), then opens TCP and TLS 1.3 connections, then sends the request. After the first
        response the name is cached and the connection stays open, so the next request needs one round trip. The notes API
        is a small model: PUT here only replaces an existing note.
      </p>
    </Figure>
  )
}
