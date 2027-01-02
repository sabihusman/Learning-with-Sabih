'use client'

// The ONLY module that imports three.js / R3F / drei. It is loaded via
// next/dynamic({ ssr: false }) from EmbeddingsViz, so three.js is code-split into
// this route's client chunk: it never enters another page's bundle and never runs
// during the static export.

import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { zoomSafeEvents } from './r3fZoomSafeEvents'
import { OrbitControls, Text, Billboard, Line } from '@react-three/drei'
import { WORDS, CLUSTERS } from './embeddingsData'
import { LABEL_FONT } from './labelFont'
import { ACCENT, INK, FADE, PAPER } from './vizPalette'

const byId = (id) => WORDS.find((w) => w.id === id)

// Sizing/coloring by selection state, pulled out of WordPoint so the styling is
// readable if/else instead of nested ternaries. state: 'selected' | 'neighbor' |
// 'dim' | 'normal'.
function pointRadius(state) {
  if (state === 'selected') return 0.3
  if (state === 'neighbor') return 0.22
  return 0.16
}

function labelColorFor(state) {
  if (state === 'dim') return FADE
  if (state === 'selected' || state === 'neighbor') return ACCENT
  return INK
}

function WordPoint({ word, state, hovered, onHover, onSelect }) {
  // state: 'selected' | 'neighbor' | 'dim' | 'normal'
  const radius = pointRadius(state)
  // Base color is the word's cluster color, so the four groups read as groups
  // before any click; selection keeps the site's accent red.
  const color = state === 'selected' || state === 'neighbor' ? ACCENT : CLUSTERS[word.group]
  const opacity = state === 'dim' ? 0.25 : 1
  const labelColor = labelColorFor(state)

  return (
    <group position={word.pos}>
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onSelect(word.id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          onHover(word.id)
        }}
        onPointerOut={() => onHover(null)}
      >
        <sphereGeometry args={[hovered && state !== 'selected' ? radius * 1.25 : radius, 24, 24]} />
        <meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.5} metalness={0.05} />
      </mesh>

      <Billboard position={[0, radius + 0.32, 0]}>
        <Text
          font={LABEL_FONT}
          fontSize={0.42}
          color={labelColor}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.012}
          outlineColor={PAPER}
          fillOpacity={opacity}
        >
          {word.label}
        </Text>
      </Billboard>
    </group>
  )
}

export default function EmbeddingsScene({ selected, neighborIds, onSelect }) {
  // Which word the pointer is over, lifted to the scene so the pointer cursor
  // is a style on this container rather than a write to document.body.
  const [hoveredId, setHoveredId] = useState(null)
  // Set after the first frame is drawn, when every point has world matrices for
  // clicks to hit. Tests wait for data-scene-ready instead of a fixed sleep.
  const [ready, setReady] = useState(false)
  const neighborSet = new Set(neighborIds)
  const sel = selected ? byId(selected) : null

  const stateFor = (id) => {
    if (!selected) return 'normal'
    if (id === selected) return 'selected'
    if (neighborSet.has(id)) return 'neighbor'
    return 'dim'
  }

  const clusterNames = Object.keys(CLUSTERS).join(', ')
  const sceneLabel = sel
    ? `3D scatter of ${WORDS.length} words in four clusters (${clusterNames}). ${sel.label} is selected, with lines to its nearest neighbours ${neighborIds.map((id) => byId(id)?.label ?? id).join(', ')}.`
    : `3D scatter of ${WORDS.length} words in four clusters (${clusterNames}), coloured by cluster. Drag to orbit, scroll to zoom, click a word to select it.`

  return (
    <div
      role="img"
      aria-label={sceneLabel}
      data-scene-ready={ready ? 'true' : 'false'}
      style={{ height: 440, width: '100%', cursor: hoveredId ? 'pointer' : 'auto' }}
    >
      <Canvas
        camera={{ position: [7, 4.5, 12], fov: 45 }}
        dpr={[1, 2]}
        // measure layout pixels, not getBoundingClientRect, so the canvas is not
        // double-scaled when the topic column is zoomed on wide screens
        resize={{ offsetSize: true }}
        events={zoomSafeEvents}
        onPointerMissed={() => onSelect(null)}
        onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))}
      >
        <color attach="background" args={[PAPER]} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[6, 9, 7]} intensity={0.7} />

        {/* neighbour links from the selected word to its nearest points */}
        {sel &&
          neighborIds.map((nid) => {
            const n = byId(nid)
            return n ? <Line key={nid} points={[sel.pos, n.pos]} color={ACCENT} lineWidth={2} /> : null
          })}

        {WORDS.map((w) => (
          <WordPoint
            key={w.id}
            word={w}
            state={stateFor(w.id)}
            hovered={hoveredId === w.id}
            onHover={setHoveredId}
            onSelect={onSelect}
          />
        ))}

        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom
          enableRotate
          minDistance={6}
          maxDistance={28}
        />
      </Canvas>
    </div>
  )
}
