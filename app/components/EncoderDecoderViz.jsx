'use client'

import { useState } from 'react'
import Figure from './Figure'
import { SENTENCE, canAttend, visibleWords, rowWords, colWords, allowedCount, ownWordsSoFar } from './encoderDecoderData'
import { INK, FADE, ACCENT, BLUE, PURPLE, MONO } from './vizPalette'
import shared from './vizShared.module.css'
import styles from './EncoderDecoderViz.module.css'

// One colour per mode: blue for the open encoder grid, accent red for the restricted
// decoder grid, purple for the grid that joins the two.
const MODE_INFO = {
  encoder: {
    color: BLUE,
    button: 'Encoder',
    title: 'encoder (full)',
    rule: 'Encoder: every word sees the whole sentence',
    rows: 'the word that is looking',
    cols: 'the word it looks at',
  },
  decoder: {
    color: ACCENT,
    button: 'Decoder',
    title: 'decoder (causal)',
    rule: 'Decoder: each word sees itself and the words before it',
    rows: 'the word that is looking',
    cols: 'the word it looks at',
  },
  cross: {
    color: PURPLE,
    button: 'Cross-attention',
    title: 'decoder looking at the encoder (cross-attention)',
    rule: 'Cross-attention: each output word sees every input word',
    rows: 'Spanish output words',
    cols: 'English input words',
  },
}

// ── SVG geometry ──────────────────────────────────────────────────────────────
// Sized for the ten-word sentence in both directions. Cross mode has nine rows and
// leaves the last row's space empty, so the figure does not change height.
const N = SENTENCE.length
const CELL = 26
const GAP = 2
const ROW_LABEL_W = 58
const COL_LABEL_H = 66
const PAD = 10

const GRID_SIDE = N * (CELL + GAP) - GAP
const VB_W = ROW_LABEL_W + GRID_SIDE + PAD
const VB_H = COL_LABEL_H + GRID_SIDE + PAD

const colX = (col) => ROW_LABEL_W + col * (CELL + GAP)
const rowY = (row) => COL_LABEL_H + row * (CELL + GAP)

export default function EncoderDecoderViz() {
  const [mode, setMode] = useState('encoder')
  const [selectedRow, setSelectedRow] = useState(null)
  const info = MODE_INFO[mode]
  const color = info.color
  const rows = rowWords(mode)
  const cols = colWords(mode)
  const count = allowedCount(mode)

  // Switching to a grid with fewer rows drops a selection that no longer exists.
  const pickMode = (next) => {
    setMode(next)
    setSelectedRow((row) => (row != null && row >= rowWords(next).length ? null : row))
  }

  // Rows are SVG groups, so they need the keyboard affordances a native button
  // would give for free: Enter or Space selects the row.
  const onRowKeyDown = (e, row) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setSelectedRow(row)
    }
  }

  const controls = [
    ...Object.entries(MODE_INFO).map(([id, m]) => ({ label: m.button, onClick: () => pickMode(id), active: mode === id })),
    { label: 'Clear selection', onClick: () => setSelectedRow(null), disabled: selectedRow == null },
  ]

  const readouts = [
    { label: 'mode', value: info.rule },
    { label: 'cells allowed', value: `${count.allowed} of ${count.total}` },
    {
      label: mode === 'cross' ? 'selected word can see (input)' : 'selected word can see',
      value: selectedRow != null ? visibleWords(mode, selectedRow).join(', ') : 'nothing selected',
    },
    ...(mode === 'cross'
      ? [{ label: 'and of its own sentence', value: selectedRow != null ? ownWordsSoFar(selectedRow).join(', ') : 'nothing selected' }]
      : []),
  ]

  const status = selectedRow != null ? `"${rows[selectedRow]}" may look at the highlighted cells` : 'Click a word on the left to see what it may look at'

  return (
    <Figure
      eyebrow="Transformers"
      title={`Attention mask: ${info.title}`}
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis={'Switch between Encoder and Decoder and count what changes. In Decoder, click "the" at the top and then "tired" at the bottom. Then open Cross-attention: what are the rows now, and what are the columns? Click "cruzó".'}
    >
      <p className={styles.axes}>
        Rows: {info.rows}. Columns: {info.cols}.
      </p>
      <svg
        role="group"
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className={styles.svg}
        aria-label={`A grid of ${rows.length} rows by ${cols.length} columns. Rows: ${info.rows}. Columns: ${info.cols}. A filled cell means the row word may look at the column word. ${info.rule}.`}
      >
        {/* column labels, rotated so ten words fit above narrow columns */}
        {cols.map((word, col) => (
          <text
            key={col}
            x={colX(col) + CELL / 2}
            y={COL_LABEL_H - 6}
            fontSize={10.5}
            fill={INK}
            fontFamily={MONO}
            textAnchor="start"
            transform={`rotate(-45, ${colX(col) + CELL / 2}, ${COL_LABEL_H - 6})`}
          >
            {word}
          </text>
        ))}

        {/* row labels */}
        {rows.map((word, row) => (
          <text
            key={row}
            x={ROW_LABEL_W - 8}
            y={rowY(row) + CELL / 2 + 4}
            fontSize={10.5}
            fill={selectedRow === row ? color : INK}
            fontWeight={selectedRow === row ? 700 : 400}
            fontFamily={MONO}
            textAnchor="end"
          >
            {word}
          </text>
        ))}

        {/* grid rows: each row is one clickable hit target covering its label + cells */}
        {rows.map((word, row) => (
          <g
            key={row}
            className={styles.row}
            data-row={row}
            role="button"
            tabIndex={0}
            aria-pressed={selectedRow === row}
            aria-label={`Show what "${word}" may look at`}
            onClick={() => setSelectedRow(row)}
            onKeyDown={(e) => onRowKeyDown(e, row)}
          >
            <rect
              x={0}
              y={rowY(row) - 1}
              width={VB_W}
              height={CELL + 2}
              fill={selectedRow === row ? color : 'transparent'}
              fillOpacity={selectedRow === row ? 0.1 : 1}
            />
            {cols.map((__, col) => {
              const on = canAttend(mode, row, col)
              return (
                <rect
                  key={col}
                  data-cell={on ? 'on' : 'off'}
                  x={colX(col)}
                  y={rowY(row)}
                  width={CELL}
                  height={CELL}
                  rx={3}
                  fill={on ? color : 'none'}
                  fillOpacity={on ? (selectedRow === null || selectedRow === row ? 1 : 0.25) : 1}
                  stroke={on ? 'none' : FADE}
                  strokeWidth={1}
                  strokeOpacity={0.6}
                />
              )
            })}
          </g>
        ))}
      </svg>

      <div className={shared.legend}>
        <span className={shared.legendItem}>
          <span className={shared.swatch} style={{ background: color }} />
          may look
        </span>
        <span className={shared.legendItem}>
          <span className={`${shared.swatch} ${styles.maskedSwatch}`} />
          masked
        </span>
      </div>

      <p className={shared.caption}>
        The grid shows the rule for what each word may look at, computed for every cell. It does not show how
        strongly a word attends to the words it is allowed to see. In Cross-attention the output is a Spanish
        translation of the sentence, nine words for the English ten.
      </p>
    </Figure>
  )
}
