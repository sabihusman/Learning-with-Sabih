'use client'

import { useMemo, useState } from 'react'
import ChoiceGroup from './ChoiceGroup'
import Figure from './Figure'
import { useTickSim } from './useTickSim'
import { CHECKS, G, P, RUNS, framesOf, noteFor } from './tlsData'
import shared from './vizShared.module.css'
import styles from './TlsViz.module.css'

const OUTCOMES = { open: 'in progress', secure: 'secure', stopped: 'closed by the browser' }
const VERDICTS = {
  pass: { mark: '✓', word: 'passed' },
  fail: { mark: '✗', word: 'failed' },
  none: { mark: '·', word: 'not checked' },
}

const short = (hex) => (hex.length > 28 ? `${hex.slice(0, 28)}…` : hex)
const orDash = (value) => value ?? '?'

function Party({ id, name, party, differs }) {
  return (
    <div className={styles.party} data-party={id}>
      <div className={styles.partyName}>{name}</div>
      <div>keeps secret: {orDash(party.secret)}</div>
      <div>sends: {orDash(party.share)}</div>
      <div className={differs ? styles.changed : styles.sharedNumber} data-testid={`shared-${id}`}>shared number: {orDash(party.shared)}</div>
    </div>
  )
}

// The newest message is shown in full; earlier ones shrink to one line, so the
// figure stays short enough to step through on a phone.
function Message({ message, peer, current }) {
  const { id, from, name, text, sent, sealed, opened } = message
  return (
    <li className={`${styles.message} ${styles[from]}`} data-message={id} data-encrypted={sealed !== null}>
      <div className={styles.route}>
        <strong>{name}</strong> <span>from {from === 'browser' ? 'the browser' : peer}</span>
      </div>
      {current && sealed === null && <div>anyone can read: {text}</div>}
      {current && sealed !== null && (
        <>
          <div className={styles.wire}>a listener sees: {short(sealed.body)}</div>
          <div>{opened ? `inside: ${text}` : 'inside: the browser cannot open it'}</div>
        </>
      )}
      {current && sent && <div className={styles.changed}>changed on the way; the server sent: {sent}</div>}
    </li>
  )
}

function verdictOf(checks, id) {
  if (!(id in checks)) return 'none'
  return checks[id] ? 'pass' : 'fail'
}

function Check({ id, label, verdict }) {
  const { mark, word } = VERDICTS[verdict]
  return (
    <li className={styles[verdict]} data-check={id} data-verdict={verdict}>
      <span aria-hidden="true">{mark}</span>
      <span>{`${label}: ${word}`}</span>
    </li>
  )
}

export default function TlsViz() {
  const [run, setRun] = useState(RUNS[0])
  const frames = useMemo(() => framesOf(run), [run])
  const { sim, setSim, playing, done, advance, togglePlay, reset } = useTickSim({
    initialState: () => ({ tick: 0 }),
    step: (s) => ({ tick: s.tick + 1 }),
    maxTick: frames.length - 1,
    playMs: 3000,
  })
  const frame = frames[sim.tick]
  const differs = frame.browser.shared !== frame.peer.shared
  const encrypted = frame.messages.filter((m) => m.sealed !== null).length

  return (
    <Figure
      eyebrow="TLS"
      title="One handshake, five ways it can go"
      controls={[
        { label: 'Step', onClick: advance, variant: 'primary', disabled: done },
        { label: 'Back', onClick: () => setSim((s) => ({ tick: s.tick - 1 })), disabled: sim.tick === 0 },
        { label: playing ? 'Pause' : 'Play', onClick: togglePlay, disabled: done },
        { label: 'Reset', onClick: reset, disabled: sim.tick === 0 },
      ]}
      speedControl
      status={noteFor(run, frame)}
      readouts={[
        { label: 'connection', value: OUTCOMES[frame.outcome] },
        { label: 'readable messages', value: frame.messages.length - encrypted },
        { label: 'encrypted messages', value: encrypted },
        { label: 'requests sent', value: frame.requests },
      ]}
      tryThis="Step through No attack and find the last message a listener can read. Then run each attack to its end and note which check fails. In Copied certificate, see how far Mallory gets with a real certificate."
    >
      <ChoiceGroup
        label="run"
        options={RUNS}
        value={run.id}
        onChange={(id) => {
          reset()
          setRun(RUNS.find((r) => r.id === id))
        }}
        testPrefix="run"
      />

      <div className={styles.wrap}>
        <div className={styles.parties}>
          <Party id="browser" name="Browser" party={frame.browser} differs={differs} />
          <Party id="peer" name={run.peer} party={frame.peer} differs={differs} />
        </div>
        <p className={styles.public}>
          Everyone knows {G} and {P}. Each side sends {G} multiplied by itself as many times as its secret says, keeping only the remainder after dividing by {P}.
        </p>

        <ol className={styles.messages} aria-label="Messages so far">
          {frame.messages.map((m) => (
            <Message key={m.id} message={m} peer={run.peer === 'Mallory' ? 'Mallory' : 'the server'} current={m === frame.messages.at(-1)} />
          ))}
        </ol>

        <div className={`${shared.groupLabel} ${styles.checksLabel}`}>what the browser checks</div>
        <ul className={styles.checks}>
          {CHECKS.map((c) => (
            <Check key={c.id} id={c.id} label={c.label} verdict={verdictOf(frame.checks, c.id)} />
          ))}
        </ul>
      </div>

      <p className={shared.caption}>
        Tiny numbers and a simple hash: this shows how the steps fit together, and protects nothing. The keys,
        signatures, codes and checks are computed. A real server sends its messages together, with one more that is
        left out here, and a real browser also checks the certificate&apos;s dates.
      </p>
    </Figure>
  )
}
