'use client'

// The ONLY module that imports three.js / R3F / drei. It is loaded via
// next/dynamic({ ssr: false }) from AttentionViz, so three.js is code-split into
// this route's client chunk: it never enters another page's bundle and never runs
// during the static export. (Same isolation as the embeddings topic.)

import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { zoomSafeEvents } from './r3fZoomSafeEvents'
import { OrbitControls, Text, Billboard, Line } from '@react-three/drei'
import { WORDS, SENTENCE } from './attentionData'
import { LABEL_FONT } from './labelFont'
import { ACCENT, INK, FADE, PAPER } from './vizPalette'

const byId = (id) => WORDS.find((w) => w.id === id)

// Word labels alternate above and below their node: adjacent words sit only
// 1.3 units apart, so two neighbouring labels on the same side would overlap
// ("animal"/"didn't", "street"/"because", "was"/"tired") at the desktop camera.
const LABEL_GAP = 0.34
const labelSide = (id) => (id % 2 === 0 ? 1 : -1)

// interpolate between two hex colors by t in [0,1]
const hexToRgb = (h) => [Number.parseInt(h.slice(1, 3), 16), Number.parseInt(h.slice(3, 5), 16), Number.parseInt(h.slice(5, 7), 16)]
const FADE_RGB = hexToRgb(FADE)
const ACCENT_RGB = hexToRgb(ACCENT)
const lerpColor = (t) => {
  const c = FADE_RGB.map((a, i) => Math.round(a + (ACCENT_RGB[i] - a) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

// Sizing/coloring by selection state, pulled out of WordPoint so the styling is
// readable if/else instead of nested ternaries. The selected word is largest and
// accent; with a selection active, the others scale and tint by their weight.
function nodeRadius(selected, anySelected, weight) {
  if (selected) return 0.32
  if (anySelected) return 0.14 + weight * 0.16
  return 0.18
}

function nodeColor(selected, anySelected, weight) {
  if (selected) return ACCENT
  if (anySelected) return lerpColor(weight)
  return INK
}

function WordPoint({ word, selected, weight, anySelected, onSelect, onHover }) {
  const [hovered, setHovered] = useState(false)
  // when a word is selected, every other word is styled by how strongly the
  // selected word attends to it (weight). With nothing selected, all are neutral.
  const radius = nodeRadius(selected, anySelected, weight)
  const color = nodeColor(selected, anySelected, weight)
  const labelColor = nodeColor(selected, anySelected, weight)
  const labelOpacity = selected || !anySelected ? 1 : 0.35 + weight * 0.65

  return (
    <group position={word.pos}>
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onSelect(word.id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
          onHover(true)
        }}
        onPointerOut={() => {
          setHovered(false)
          onHover(false)
        }}
      >
        <sphereGeometry args={[hovered && !selected ? radius * 1.25 : radius, 24, 24]} />
        <meshStandardMaterial color={color} roughness={0.5} metalness={0.05} />
      </mesh>

      <Billboard position={[0, labelSide(word.id) * (radius + LABEL_GAP), 0]}>
        <Text
          font={LABEL_FONT}
          fontSize={0.46}
          color={labelColor}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.012}
          outlineColor={PAPER}
          fillOpacity={labelOpacity}
        >
          {word.label}
        </Text>
      </Billboard>
    </group>
  )
}

// row: the selected word's softmax weights (one per word). Visual strength is
// scaled by the row's largest weight, because real weights rarely reach 1.
export default function AttentionScene({ selected, row, onSelect }) {
  const sel = selected != null ? byId(selected) : null
  const rowMax = row ? Math.max(...row) : 1
  const weights = selected != null && row ? Object.fromEntries(row.map((w, j) => [j, w / rowMax])) : {}
  // Hover state lives here so the pointer cursor is scoped to this container
  // rather than written onto document.body.
  const [hovering, setHovering] = useState(false)

  const ariaLabel = `3D scene of the sentence "${SENTENCE.join(' ')}", one sphere per word in reading order. ${
    sel
      ? `"${sel.label}" is selected; lines from it to the other words are thicker and redder the more strongly it attends to them.`
      : 'No word is selected. Drag to orbit, scroll to zoom, click a word to draw its attention links.'
  }`

  return (
    <div style={{ height: 440, width: '100%', cursor: hovering ? 'pointer' : 'auto' }} role="img" aria-label={ariaLabel}>
      {/* offsetSize: measure layout pixels, not getBoundingClientRect, so the canvas
          is not double-scaled when the topic column is zoomed on wide screens */}
      <Canvas camera={{ position: [0, 2.2, 15], fov: 45 }} dpr={[1, 2]} resize={{ offsetSize: true }} events={zoomSafeEvents} onPointerMissed={() => onSelect(null)}>
        <color attach="background" args={[PAPER]} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[5, 9, 7]} intensity={0.7} />

        {/* attention links from the selected word; thicker + brighter = stronger */}
        {sel &&
          WORDS.filter((w) => w.id !== selected).map((w) => {
            const wt = weights[w.id] ?? 0
            if (wt < 0.05) return null
            return (
              <Line
                key={w.id}
                points={[sel.pos, w.pos]}
                color={lerpColor(wt)}
                lineWidth={1 + wt * 5}
                transparent
                opacity={0.3 + wt * 0.7}
              />
            )
          })}

        {WORDS.map((w) => (
          <WordPoint
            key={w.id}
            word={w}
            selected={selected === w.id}
            weight={weights[w.id] ?? 0}
            anySelected={selected != null}
            onSelect={onSelect}
            onHover={setHovering}
          />
        ))}

        <OrbitControls makeDefault enablePan={false} enableZoom enableRotate minDistance={7} maxDistance={30} />
      </Canvas>
    </div>
  )
}
