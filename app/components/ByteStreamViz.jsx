'use client'

import { useState } from 'react'
import Figure from './Figure'
import { CATEGORICAL, textColor } from './vizPalette'
import { MESSAGES, READ_SIZES, udpReads, tcpReads, byteOwners } from './tcpUdpData'
import shared from './vizShared.module.css'
import styles from './TcpUdpViz.module.css'

const COLOR = (i) => CATEGORICAL[i % CATEGORICAL.length]
const OWNERS = byteOwners(MESSAGES)
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

// one read drawn as a chip of letter cells, each tinted by the message it came from
function Chip({ letters, owners, note }) {
  return (
    <span className={styles.chip}>
      {letters.split('').map((ch, i) => (
        <span key={i} className={styles.byte} style={{ background: textColor(COLOR(owners[i])) }}>
          {ch}
        </span>
      ))}
      {note && <span className={styles.chipNote}>{note}</span>}
    </span>
  )
}

export default function ByteStreamViz() {
  const [size, setSize] = useState(READ_SIZES[0])

  const udp = udpReads(MESSAGES, size)
  const tcp = tcpReads(MESSAGES, size)
  const wholeUdp = udp.filter((r) => r.dropped === 0).length
  const wholeTcp = tcp.filter((r) => MESSAGES.includes(r.data)).length
  const cut = udp.filter((r) => r.dropped > 0).length

  const readouts = [
    { label: 'datagram reads', value: udp.length },
    { label: 'whole messages', value: `${wholeUdp} of ${MESSAGES.length}` },
    { label: 'stream reads', value: tcp.length },
    { label: 'reads matching a message', value: wholeTcp },
  ]

  const status = `Reading up to ${size} bytes at a time. Datagrams: ${plural(udp.length, 'read')}, one per message${cut ? `, ${cut} cut short` : ''}. Byte stream: ${plural(tcp.length, 'read')}, and ${wholeTcp === 0 ? 'none lines up with a message' : `${wholeTcp} line up with a message`}.`

  // owners for each TCP read: consecutive slices of the stream (every read but the
  // last is exactly `size` bytes, so read i starts at byte i * size)
  const tcpChips = tcp.map((r, i) => ({ ...r, owners: OWNERS.slice(i * size, i * size + r.data.length) }))

  return (
    <Figure
      eyebrow="TCP and UDP"
      title="Three messages, read back"
      status={status}
      readouts={readouts}
      tryThis="Switch the read size between 4, 6, and 16 bytes. Watch which reads still line up with the three messages the sender wrote, and what happens to a datagram that is larger than the reader's buffer."
    >
      <div className={shared.group} role="group" aria-label="Read size">
        <span className={shared.groupLabel}>read up to</span>
        {READ_SIZES.map((z) => (
          <button key={z} type="button" className={shared.btn} aria-pressed={z === size} onClick={() => setSize(z)}>
            {z} bytes
          </button>
        ))}
      </div>

      <div className={styles.rows}>
        <div className={styles.row} data-row="sent">
          <span className={styles.rowLabel}>the sender writes</span>
          <span className={styles.chips}>
            {MESSAGES.map((m, i) => (
              <Chip key={i} letters={m} owners={Array.from(m, () => i)} />
            ))}
          </span>
        </div>
        <div className={styles.row} data-row="datagram">
          <span className={styles.rowLabel}>datagrams: each read returns one message</span>
          <span className={styles.chips}>
            {udp.map((r, i) => (
              <Chip key={i} letters={r.data} owners={Array.from(r.data, () => i)} note={r.dropped ? `${plural(r.dropped, 'byte')} discarded` : null} />
            ))}
          </span>
        </div>
        <div className={styles.row} data-row="stream">
          <span className={styles.rowLabel}>byte stream: each read returns the next bytes</span>
          <span className={styles.chips}>
            {tcpChips.map((r, i) => (
              <Chip key={i} letters={r.data} owners={r.owners} />
            ))}
          </span>
        </div>
      </div>

      <p className={shared.caption}>
        Both rows are computed from the same three writes. The datagram row follows UDP: one read returns one datagram,
        and bytes that do not fit the reader&apos;s buffer are thrown away. The stream row follows TCP: the writes join
        one sequence of bytes, and a read returns up to the requested number. It assumes all three writes arrived
        before the first read; in practice a read can also return fewer bytes than asked for.
      </p>
    </Figure>
  )
}
