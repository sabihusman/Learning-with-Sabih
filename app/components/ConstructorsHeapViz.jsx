'use client'

import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import Figure from './Figure'
import { useAnimationSpeedRef } from './animationSpeed'
import { usePacedInterval } from './usePacedInterval'
import { prefersReducedMotion } from './motion'
import { BLUE, BLUE_SOFT, PANEL, RULE } from './vizPalette'
import shared from './vizShared.module.css'
import {
  CODE_LINES,
  STATES,
  LAST_STEP,
  referenceCount,
  heapObjectCount,
} from './constructorsHeapData'
import styles from './ConstructorsHeapViz.module.css'

const PLAY_MS = 1300

// ── SVG geometry ────────────────────────────────────────────────────────────────
const VB_W = 420
const VB_H = 210

// Left column: the stack frame and its variable slots.
const STACK_X = 20
const STACK_W = 150
const SLOT_X = STACK_X + 14
const SLOT_W = 122
const SLOT_H = 30
const SLOT_GAP = 12
const SLOT_TOP = 74 // first slot's y

// Right column: the heap object box.
const HEAP_X = 262
const HEAP_W = 138
const HEAP_TOP = 78
const HEAP_H = 66

const slotY = (i) => SLOT_TOP + i * (SLOT_H + SLOT_GAP)

export default function ConstructorsHeapViz() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const state = STATES[step]
  const done = step >= LAST_STEP
  const isPlaying = playing && !done

  const svgRef = useRef(null)

  // Stable ref to the shared animation-speed multiplier: the flourish effect
  // reads it at fire time, so a speed change never replays the flourish.
  const speedRef = useAnimationSpeedRef()

  // Auto-advance through the shared paced-interval hook (setInterval, never
  // requestAnimationFrame): gated on playing until done, paced by the shared
  // animation-speed multiplier.
  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(LAST_STEP, s + 1)))

  // Cosmetic flourish only: when the field mutates on the final step, pulse both
  // arrows to make "same object, two names" land. Pure animation, no state change.
  useEffect(() => {
    if (!state.highlight || !svgRef.current) return
    // Reduced motion: the arrows already sit at their end state (opacity 1), so
    // there is nothing to apply; just skip the pulse.
    if (prefersReducedMotion()) return
    const nodes = Array.from(svgRef.current.querySelectorAll('[data-arrow]'))
    if (nodes.length === 0) return
    animate(nodes, {
      opacity: [1, 0.35, 1],
      duration: 620 / speedRef.current,
      ease: 'inOutQuad',
    })
  }, [step, state.highlight, speedRef])

  const onStep = () => setStep((s) => Math.min(LAST_STEP, s + 1))
  const reset = () => {
    setPlaying(false)
    setStep(0)
  }

  const controls = [
    { label: 'Step', onClick: onStep, variant: 'primary', disabled: done },
    { label: isPlaying ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: reset, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'References', value: referenceCount(state) },
    { label: 'Heap objects', value: heapObjectCount(state) },
    { label: 'step', value: `${step} / ${LAST_STEP}` },
  ]

  const heapCX = HEAP_X // left edge of the heap box (arrow target)
  const heapCY = HEAP_TOP + HEAP_H / 2

  return (
    <Figure
      eyebrow="Constructors"
      title="One object, two names"
      controls={controls}
      speedControl
      status={state.status}
      readouts={readouts}
      tryThis="Step through one line at a time, watching the two readouts. After the last step, work out what a.name is, and how many objects there are."
    >
      <div className={styles.layout}>
        {/* The code under trace. Lines come from data as strings, rendered in a mono
            block; the active line is highlighted as each step runs. */}
        <pre className={styles.code} aria-label="Java snippet being traced">
          {CODE_LINES.map((text, i) => (
            <code
              key={text}
              className={`${styles.codeLine} ${state.line === i + 1 ? styles.codeActive : ''}`}
            >
              {text}
            </code>
          ))}
        </pre>

        <div className={`${shared.scroll} ${styles.stage}`}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className={styles.svg}
          role="img"
          aria-label={`Memory trace, step ${step} of ${LAST_STEP}: ${referenceCount(state)} references pointing at ${heapObjectCount(state)} heap object. ${state.status}`}
        >
          {/* arrowhead marker */}
          <defs>
            <marker id="ch-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={BLUE} />
            </marker>
          </defs>

          {/* ── THE STACK ─────────────────────────────────────────────── */}
          <text x={STACK_X} y={40} className={styles.panelLabel}>
            THE STACK
          </text>
          <rect
            x={STACK_X}
            y={54}
            width={STACK_W}
            height={VB_H - 74}
            rx={8}
            fill={PANEL}
            stroke={RULE}
            strokeWidth={1}
          />
          <text x={STACK_X + 10} y={68} className={styles.frameTag}>
            main() frame
          </text>

          {['a', 'b'].map((varName, i) => {
            const slot = state.slots.find((s) => s.name === varName)
            const present = Boolean(slot)
            const y = slotY(i)
            return (
              <g key={varName}>
                <text opacity={present ? 1 : 0.65} x={SLOT_X - 4} y={y + SLOT_H / 2 + 4} className={styles.slotName}>
                  {varName}
                </text>
                <rect
                  opacity={present ? 1 : 0.28}
                  x={SLOT_X + 16}
                  y={y}
                  width={SLOT_W - 16}
                  height={SLOT_H}
                  rx={5}
                  fill={PANEL}
                  stroke={slot && slot.ref ? BLUE : BLUE_SOFT}
                  strokeWidth={slot && slot.ref ? 1.6 : 1}
                />
                {present && !slot.ref && (
                  <text x={SLOT_X + 16 + (SLOT_W - 16) / 2} y={y + SLOT_H / 2 + 5} className={styles.dash}>
                    &ndash;
                  </text>
                )}
                {present && slot.ref && (
                  <text x={SLOT_X + 16 + (SLOT_W - 16) / 2} y={y + SLOT_H / 2 + 4} className={styles.refTag}>
                    ref
                  </text>
                )}

                {/* reference arrow from this slot to the heap object */}
                {present && slot.ref && state.heap && (
                  <line
                    data-arrow
                    x1={SLOT_X + SLOT_W}
                    y1={y + SLOT_H / 2}
                    x2={heapCX - 2}
                    y2={heapCY}
                    stroke={BLUE}
                    strokeWidth={1.6}
                    markerEnd="url(#ch-arrow)"
                  />
                )}
              </g>
            )
          })}

          {/* ── THE HEAP ──────────────────────────────────────────────── */}
          <text x={HEAP_X} y={40} className={styles.panelLabel}>
            THE HEAP
          </text>
          {state.heap ? (
            <g>
              <rect
                x={HEAP_X}
                y={HEAP_TOP}
                width={HEAP_W}
                height={HEAP_H}
                rx={8}
                fill="#ffffff"
                stroke={BLUE}
                strokeWidth={1.6}
              />
              <text x={HEAP_X + 12} y={HEAP_TOP + 22} className={styles.heapType}>
                Dog
              </text>
              <line
                x1={HEAP_X + 10}
                y1={HEAP_TOP + 30}
                x2={HEAP_X + HEAP_W - 10}
                y2={HEAP_TOP + 30}
                stroke={RULE}
                strokeWidth={1}
              />
              {/* The box exists once allocated (step 2), but the name field only
                  appears once the constructor has initialized it (step 3). */}
              {state.heap.name === null ? (
                <text x={HEAP_X + 12} y={HEAP_TOP + 50} className={styles.heapEmpty}>
                  name = null
                </text>
              ) : (
                <text x={HEAP_X + 12} y={HEAP_TOP + 50} className={styles.heapField}>
                  name ={' '}
                  <tspan className={state.highlight ? styles.heapValueHot : styles.heapValue}>
                    {`"${state.heap.name}"`}
                  </tspan>
                </text>
              )}
            </g>
          ) : (
            <text x={HEAP_X} y={HEAP_TOP + 40} className={styles.heapEmpty}>
              no object yet
            </text>
          )}
        </svg>
        </div>
      </div>

      <p className={shared.caption}>
        References and heap objects are counted from the current step, so the readouts always match the picture.
        The trace is a fixed sequence for this three-line snippet. Drawing variables on a stack and objects on a
        heap is the usual model for reasoning about Java, not a layout the language requires.
      </p>
    </Figure>
  )
}
