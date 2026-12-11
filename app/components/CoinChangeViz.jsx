'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { usePacedInterval } from './usePacedInterval'
import { INK, FADE, ACCENT, ACCENT_SOFT, OK, LINE } from './vizPalette'
import { COIN_SETS, coinChangeFrames, traceCoins, greedyCoins } from './dpData'
import shared from './vizShared.module.css'
import styles from './DynamicProgrammingViz.module.css'

const PLAY_MS = 600
const MAX_AMOUNT = 15
const DEFAULT_AMOUNT = 6
const SETS = [
  { key: 'odd', label: 'Coins 1, 3, 4' },
  { key: 'us', label: 'Coins 1, 5, 10, 25' },
]

const PITCH = 34
const CELL = 30
const PAD = 14

const sum = (xs) => xs.join(' + ')

export default function CoinChangeViz() {
  const [setKey, setSetKey] = useState('odd')
  const [amount, setAmount] = useState(DEFAULT_AMOUNT)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const coins = COIN_SETS[setKey]
  const frames = useMemo(() => coinChangeFrames(coins, amount), [coins, amount])
  const last = frames.length - 1
  const done = step >= last
  const f = frames[step]

  usePacedInterval(playing && !done, PLAY_MS, () => setStep((s) => Math.min(last, s + 1)))

  const restart = () => {
    setPlaying(false)
    setStep(0)
  }

  const answer = done ? traceCoins(f.choice, amount) : []
  // cells on the traced answer: amount, amount - c1, ... down to 0
  const pathCells = new Set()
  if (done) {
    let a = amount
    pathCells.add(a)
    for (const c of answer) {
      a -= c
      pathCells.add(a)
    }
  }
  const greedy = greedyCoins(coins, amount)

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(last, s + 1)), variant: 'primary', disabled: done },
    { label: playing && !done ? 'Pause' : 'Play', onClick: () => setPlaying((p) => !p), disabled: done },
    { label: 'Reset', onClick: restart, disabled: step === 0 },
  ]

  const readouts = [
    { label: 'amount', value: amount },
    { label: 'fewest coins', value: done ? f.best[amount] : '-' },
    { label: 'largest coin first', value: greedy ? greedy.length : 'stuck' },
    { label: 'cells filled', value: f.best.length },
  ]

  let status
  if (step === 0) status = `best(0) = 0: no coins make 0. Step to fill best(1) up to best(${amount}).`
  else if (!done || f.current === amount) {
    const parts = f.candidates.map((c) => `best(${c.from}) + 1 = ${c.total} with a ${c.coin}`).join('; ')
    status = `best(${f.current}): ${parts}. Smallest: ${f.pick.total}.`
    if (done) status += ` Answer: ${sum(answer)}. Largest coin first: ${greedy ? sum(greedy) : 'stuck'}.`
  }

  const W = PAD * 2 + (amount + 1) * PITCH
  const fromSet = new Set((f.candidates || []).map((c) => c.from))
  const pickFrom = f.pick ? f.pick.from : null

  return (
    <Figure
      eyebrow="Optimization"
      title="Coin change, filled as a table"
      controls={controls}
      speedControl
      status={status}
      readouts={readouts}
      tryThis="With coins 1, 3, 4, step to the end for 6 and compare the fewest coins with the largest-coin-first count. Try 10 too. Then switch to coins 1, 5, 10, 25 and try a few amounts: for those coins the two always agree."
    >
      <div className={shared.group} role="group" aria-label="Coin set">
        {SETS.map((s) => (
          <button
            key={s.key}
            type="button"
            className={shared.btn}
            aria-pressed={s.key === setKey}
            onClick={() => {
              if (s.key === setKey) return
              restart()
              setSetKey(s.key)
            }}
          >
            {s.label}
          </button>
        ))}
        <span className={styles.nControl}>
          <label htmlFor="cc-amount" className={shared.groupLabel}>amount</label>
          <input
            id="cc-amount"
            className={`${shared.slider} ${styles.nSlider}`}
            type="range"
            min={1}
            max={MAX_AMOUNT}
            step={1}
            value={amount}
            onChange={(e) => {
              restart()
              setAmount(Number(e.target.value))
            }}
          />
          <span className={styles.nValue}>{amount}</span>
        </span>
      </div>

      <div className={shared.scroll}>
        <svg viewBox={`0 0 ${W} 70`} className={styles.svg} style={{ maxWidth: `${W}px`, minWidth: `${Math.min(W, 350)}px`, margin: '0 auto' }} role="img" aria-label={`Fewest-coins table for amounts 0 to ${amount}`}>
          {Array.from({ length: amount + 1 }, (_, a) => {
            const filled = a < f.best.length
            const isCur = !done && a === f.current && step > 0
            const isPick = !done && a === pickFrom
            const isCand = !done && fromSet.has(a)
            const onPath = pathCells.has(a)
            const x = PAD + a * PITCH
            const fill = onPath ? OK : isCur ? ACCENT : filled ? ACCENT_SOFT : '#ffffff'
            const stroke = isPick ? ACCENT : isCand ? ACCENT : onPath ? OK : filled ? ACCENT : LINE
            const state = onPath ? 'path' : isCur ? 'current' : isPick ? 'pick' : isCand ? 'candidate' : filled ? 'filled' : 'empty'
            return (
              <g key={a} data-amount={a} data-state={state}>
                <text x={x + CELL / 2} y={22} className={styles.nodeText} fill={FADE} textAnchor="middle">{a}</text>
                <rect x={x} y={30} width={CELL} height={CELL} rx={3} fill={fill} stroke={stroke} strokeWidth={isPick ? 2.5 : isCand ? 1.6 : 1} strokeDasharray={isCand && !isPick ? '3 2' : undefined} />
                <text x={x + CELL / 2} y={50} className={styles.nodeText} fill={onPath || isCur ? '#ffffff' : INK} textAnchor="middle">{filled ? f.best[a] : ''}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className={shared.legend}>
        <span className={shared.legendItem}>amount above each cell, fewest coins inside</span>
        <span className={shared.legendItem}>dashed: candidates, bold: the one chosen</span>
        <span className={shared.legendItem}>green: the traced answer</span>
      </div>

      <p className={shared.caption}>
        Each cell is computed for real: best(a) is one more than the smallest of best(a - c) over every coin c that fits,
        and best(0) is 0. The green cells trace the stored choices back from the amount to 0. The comparison count takes
        the largest coin that fits, again and again, and never reconsiders.
      </p>
    </Figure>
  )
}
