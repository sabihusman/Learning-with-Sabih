'use client'

// The ONLY module that imports three.js / R3F / drei. It is loaded via
// next/dynamic({ ssr: false }) from AttentionViz, so three.js is code-split into
// this route's client chunk: it never enters another page's bundle and never runs
// during the static export. (Same isolation as the embeddings topic.)

import { useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { zoomSafeEvents } from './r3fZoomSafeEvents'
import { OrbitControls, Text, Billboard, Line } from '@react-three/drei'
import { WORDS, SENTENCE } from './attentionData'
import { LABEL_FONT } from './labelFont'
import SceneLayout from './SceneLayout'
import { isTall, labelName, turnPoint } from './sceneLabels'
import { attentionColor, fadeToAccent } from './sceneColors'
import { PAPER } from './vizPalette'

const byId = (id) => WORDS.find((w) => w.id === id)

const CAMERA = [0, 2.2, 15]
const MAX_DISTANCE = 30
const FONT_SIZE = 0.46

// The spots a word tries first. Across the screen, words alternate above and below
// their dot, because neighbours are only 1.3 units apart. On a tall canvas the
// sentence runs down the screen and the words sit beside their dots.
const firstSpots = (id, tall) => {
  if (tall) return ['right', 'left']
  return id % 2 === 0 ? ['above', 'below'] : ['below', 'above']
}

// Sizing by selection state, pulled out of WordPoint so the styling is readable
// if/else instead of nested ternaries. The selected word is largest and accent;
// with a selection active, the others scale and tint by their weight.
function nodeRadius(selected, anySelected, weight) {
  if (selected) return 0.32
  if (anySelected) return 0.14 + weight * 0.16
  return 0.18
}

const linkWidth = (weight) => 1 + weight * 5

function WordPoint({ word, pos, selected, weight, anySelected, onSelect, onHover }) {
  const [hovered, setHovered] = useState(false)
  // when a word is selected, every other word is styled by how strongly the
  // selected word attends to it (weight). With nothing selected, all are neutral.
  const radius = nodeRadius(selected, anySelected, weight)
  const color = attentionColor(selected, anySelected, weight)

  return (
    <group position={pos}>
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

      <Billboard>
        <Text
          name={labelName(word.id)}
          font={LABEL_FONT}
          fontSize={FONT_SIZE}
          color={color}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.012}
          outlineColor={PAPER}
        >
          {word.label}
        </Text>
      </Billboard>
    </group>
  )
}

// Everything inside the canvas. Apart from the component below because only a child of
// <Canvas> can ask for the canvas size.
function Sentence({ selected, weights, onSelect, onHover }) {
  const tall = useThree((s) => isTall(s.size))
  const placed = useMemo(() => Object.fromEntries(WORDS.map((w) => [w.id, turnPoint(w.pos, tall)])), [tall])
  const anySelected = selected != null
  const links = anySelected ? WORDS.filter((w) => w.id !== selected && (weights[w.id] ?? 0) >= 0.05) : []

  return (
    <>
      {/* attention links from the selected word; thicker + brighter = stronger */}
      {links.map((w) => {
        const wt = weights[w.id]
        return (
          <Line
            key={w.id}
            points={[placed[selected], placed[w.id]]}
            color={fadeToAccent(wt)}
            lineWidth={linkWidth(wt)}
            transparent
            opacity={0.3 + wt * 0.7}
          />
        )
      })}

      {WORDS.map((w) => (
        <WordPoint
          key={w.id}
          word={w}
          pos={placed[w.id]}
          selected={selected === w.id}
          weight={weights[w.id] ?? 0}
          anySelected={anySelected}
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}

      <SceneLayout
        items={WORDS.map((w) => ({
          id: w.id,
          label: w.label,
          pos: placed[w.id],
          radius: nodeRadius(selected === w.id, anySelected, weights[w.id] ?? 0),
          first: firstSpots(w.id, tall),
        }))}
        lines={links.map((w) => ({ from: placed[selected], to: placed[w.id], width: linkWidth(weights[w.id]) }))}
        camera={CAMERA}
        maxDistance={MAX_DISTANCE}
        fontSize={FONT_SIZE}
        radius={0.32}
      />
    </>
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
      <Canvas camera={{ position: CAMERA, fov: 45 }} dpr={[1, 2]} resize={{ offsetSize: true }} events={zoomSafeEvents} onPointerMissed={() => onSelect(null)}>
        <color attach="background" args={[PAPER]} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[5, 9, 7]} intensity={0.7} />

        <Sentence selected={selected} weights={weights} onSelect={onSelect} onHover={setHovering} />

        <OrbitControls makeDefault enablePan={false} enableZoom enableRotate minDistance={7} maxDistance={MAX_DISTANCE} />
      </Canvas>
    </div>
  )
}
