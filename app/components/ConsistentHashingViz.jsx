'use client'

import { useState } from 'react'
import Figure from './Figure'
import {
  RING_SIZE,
  ringPos,
  KEYS,
  NODES_BASE,
  NODE_D,
  assignments,
  remapOnChange,
  movedKeys,
  modNRemapOnChange,
} from './consistentHashingData'
import { CATEGORICAL, RULE, MONO, textColor } from './vizPalette'
import { r2 } from './vizRound'
import shared from './vizShared.module.css'
import styles from './ConsistentHashingViz.module.css'

// Node identities are the shared categorical colours in order (never ACCENT,
// which means error elsewhere on the site).
const NODE_COLORS = {
  'node-A': CATEGORICAL[0],
  'node-B': CATEGORICAL[1],
  'node-C': CATEGORICAL[2],
  'node-D': CATEGORICAL[3],
}

const VB = 400
const CENTER = VB / 2
const R_NODE = 150
const R_KEY = 108

function pointAt(pos, r) {
  const angle = -Math.PI / 2 + (pos / RING_SIZE) * 2 * Math.PI
  return { x: r2(CENTER + r * Math.cos(angle)), y: r2(CENTER + r * Math.sin(angle)) }
}

export default function ConsistentHashingViz() {
  const [hasFourthNode, setHasFourthNode] = useState(false)

  const nodesCurrent = hasFourthNode ? [...NODES_BASE, NODE_D] : NODES_BASE
  const assign = assignments(KEYS, nodesCurrent)
  const ringRemap = hasFourthNode ? remapOnChange(KEYS, NODES_BASE, nodesCurrent) : 0
  const modRemap = hasFourthNode ? modNRemapOnChange(KEYS, NODES_BASE.length, nodesCurrent.length) : 0
  const moved = hasFourthNode ? new Set(movedKeys(KEYS, NODES_BASE, nodesCurrent)) : new Set()

  const controls = [
    {
      label: hasFourthNode ? 'Remove node-D' : 'Add node-D',
      onClick: () => setHasFourthNode((v) => !v),
      variant: 'primary',
    },
  ]

  const status = hasFourthNode
    ? `node-D joined. The ring remapped ${ringRemap} of ${KEYS.length} keys; hash mod n would have remapped ${modRemap}.`
    : `${nodesCurrent.length} nodes hold ${KEYS.length} keys. Add node-D and compare the two remap counts.`

  const readouts = [
    { label: 'nodes', value: nodesCurrent.length },
    { label: 'keys', value: KEYS.length },
    { label: 'keys remapped (ring)', value: ringRemap },
    { label: 'keys remapped (hash mod n)', value: modRemap },
  ]

  return (
    <Figure
      eyebrow="Consistent hashing"
      title="A ring, not a modulus"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Note which node owns each key with three nodes. Add node-D and compare the ring remap count with the hash mod n count, and find the highlighted keys. Remove node-D and check that every key returns to its old owner."
    >
      <svg
        viewBox={`0 0 ${VB} ${VB}`}
        className={styles.svg}
        role="img"
        aria-label={`${nodesCurrent.length} nodes on a hash ring holding ${KEYS.length} keys. ${status}`}
      >
        <circle cx={CENTER} cy={CENTER} r={R_NODE} fill="none" stroke={RULE} strokeWidth={1} />
        <circle cx={CENTER} cy={CENTER} r={R_KEY} fill="none" stroke={RULE} strokeWidth={1} strokeDasharray="2 3" />

        {KEYS.map((key) => {
          const owner = assign[key]
          const color = NODE_COLORS[owner]
          const keyPoint = pointAt(ringPos(key), R_KEY)
          const nodePoint = pointAt(ringPos(owner), R_NODE)
          const isMoved = moved.has(key)
          return (
            <g key={key}>
              <line
                x1={keyPoint.x}
                y1={keyPoint.y}
                x2={nodePoint.x}
                y2={nodePoint.y}
                stroke={color}
                strokeWidth={isMoved ? 1.6 : 0.6}
                strokeOpacity={isMoved ? 0.85 : 0.35}
              />
              <circle
                cx={keyPoint.x}
                cy={keyPoint.y}
                r={isMoved ? 5.5 : 4}
                fill={color}
                stroke="#ffffff"
                strokeWidth={isMoved ? 1.6 : 1}
              />
            </g>
          )
        })}

        {nodesCurrent.map((node) => {
          const p = pointAt(ringPos(node), R_NODE)
          const color = NODE_COLORS[node]
          const labelR = R_NODE + 22
          const labelPoint = pointAt(ringPos(node), labelR)
          return (
            <g key={node}>
              <circle cx={p.x} cy={p.y} r={9} fill={color} stroke="#ffffff" strokeWidth={2} />
              <text
                x={labelPoint.x}
                y={labelPoint.y}
                fontSize={11}
                fontFamily={MONO}
                fontWeight={700}
                fill={textColor(color)}
                textAnchor="middle"
              >
                {node}
              </text>
            </g>
          )
        })}
      </svg>

      <p className={shared.caption}>
        Every key and node position is the 32-bit FNV-1a hash of its name, taken mod
        {` ${RING_SIZE}`}; ownership and both remap counts are computed from those positions. The 14 keys are
        hand-picked, and each node has one ring position, so the share of keys that moves varies more than it would
        with the virtual nodes production systems use.
      </p>
    </Figure>
  )
}
