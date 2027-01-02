'use client'

import { useState } from 'react'
import Figure from './Figure'
import { SCHEDULE, processOf, stateAt } from './runCodeData'
import { ACCENT, ACCENT_SOFT, BLUE, BLUE_BG, FADE, INK, MONO, RULE } from './vizPalette'
import shared from './vizShared.module.css'

const W = 640
const H = 330
const PROC = { A: { x: 20, w: 370, threads: ['T1', 'T2'] }, B: { x: 410, w: 210, threads: ['B1'] } }
const TOP = 92

function Cell({ x, y, w, h, label, value, hot, testId }) {
  return (
    <g data-testid={testId}>
      <rect x={x} y={y} width={w} height={h} rx={4} fill={hot ? ACCENT_SOFT : '#ffffff'} stroke={hot ? ACCENT : RULE} />
      <text x={x + 8} y={y + h / 2 + 4} fontFamily={MONO} fontSize={11} fill={hot ? INK : FADE}>
        {label}
      </text>
      {value !== undefined && (
        <text x={x + w - 8} y={y + h / 2 + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={700} fill={INK}>
          {value}
        </text>
      )}
    </g>
  )
}

export default function RunCodeViz() {
  const [n, setN] = useState(0)
  const { state, last } = stateAt(n)
  const done = n === SCHEDULE.length
  const next = SCHEDULE[n]
  const hot = last?.changed

  const status = last
    ? last.text
    : 'T1 of process A is on the core. Step to run one line or make one context switch at a time.'

  const controls = [
    { label: next?.kind === 'switch' ? 'Switch' : 'Run line', onClick: () => setN((k) => Math.min(k + 1, SCHEDULE.length)), variant: 'primary', disabled: done },
    { label: 'Back', onClick: () => setN((k) => Math.max(k - 1, 0)), disabled: n === 0 },
    { label: 'Reset', onClick: () => setN(0), disabled: n === 0 },
  ]

  const readouts = [
    { label: 'on the core', value: `${state.running} (process ${processOf(state.running)})` },
    { label: "process A's count", value: String(state.count.A) },
    { label: "process B's count", value: String(state.count.B) },
    { label: 'switches within a process', value: String(state.switches.thread) },
    { label: 'switches between processes', value: String(state.switches.process) },
    { label: 'step', value: `${n} of ${SCHEDULE.length}` },
  ]

  return (
    <Figure
      eyebrow="Processes and threads"
      title="One core, three threads, two processes"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through. Watch which thread's change shows up where: T2 reads the count T1 wrote, but B1 starts from its own. Then watch the two locals named i, and compare a switch from T1 to T2 with a switch to B1."
    >
      <div className={shared.scroll}>
        <svg role="img" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: 520, height: 'auto', display: 'block' }} aria-label={`Memory of two processes and one processor core. ${status}`}>
          {/* the core */}
          <rect x={W / 2 - 150} y={8} width={300} height={44} rx={6} fill={BLUE_BG} stroke={BLUE} />
          <text x={W / 2 - 138} y={26} fontFamily={MONO} fontSize={10} fill={BLUE} letterSpacing="0.08em">
            PROCESSOR CORE
          </text>
          <text x={W / 2 - 138} y={43} fontFamily={MONO} fontSize={12} fill={INK} data-testid="core-running">
            running {state.running}, memory map of process {processOf(state.running)}
          </text>

          {Object.entries(PROC).map(([p, box]) => {
            const active = processOf(state.running) === p
            const colW = (box.w - 16 - 8 * (box.threads.length - 1)) / box.threads.length
            return (
              <g key={p}>
                <rect x={box.x} y={TOP - 22} width={box.w} height={H - TOP + 14} rx={8} fill={active ? '#fbfaf7' : '#f4f2ec'} stroke={active ? BLUE : RULE} strokeWidth={active ? 2 : 1} />
                <text x={box.x + 10} y={TOP - 6} fontFamily={MONO} fontSize={11} fontWeight={700} fill={INK}>
                  PROCESS {p}
                </text>
                <Cell x={box.x + 8} y={TOP + 2} w={box.w - 16} h={26} label="code (same program)" />
                <Cell x={box.x + 8} y={TOP + 36} w={box.w - 16} h={30} label="heap: count" value={state.count[p]} hot={hot === `count-${p}`} testId={`count-${p}`} />
                <text x={box.x + 10} y={TOP + 84} fontFamily={MONO} fontSize={10} fill={FADE}>
                  {box.threads.length > 1 ? 'shared by every thread in A' : 'only B can see this'}
                </text>
                {box.threads.map((t, k) => {
                  const x = box.x + 8 + k * (colW + 8)
                  const onCore = state.running === t
                  return (
                    <g key={t}>
                      <rect x={x} y={TOP + 96} width={colW} height={H - TOP - 112} rx={6} fill="none" stroke={onCore ? ACCENT : RULE} strokeDasharray={onCore ? undefined : '4 3'} />
                      <text x={x + 8} y={TOP + 114} fontFamily={MONO} fontSize={11} fontWeight={700} fill={onCore ? ACCENT : INK}>
                        thread {t}
                      </text>
                      <Cell x={x + 6} y={TOP + 124} w={colW - 12} h={28} label="stack: i" value={state.local[t]} hot={hot === `local-${t}`} testId={`local-${t}`} />
                      <text x={x + 8} y={TOP + 176} fontFamily={MONO} fontSize={10} fill={FADE}>
                        registers:
                      </text>
                      <text x={x + 8} y={TOP + 192} fontFamily={MONO} fontSize={11} fill={hot === `regs-${t}` ? ACCENT : INK} data-testid={`regs-${t}`}>
                        {state.regs[t]}
                      </text>
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>
      <p className={shared.caption}>
        A simplified address space: real ones also hold static data, libraries and more, and the operating system decides
        when to switch, usually when a thread&apos;s time slice ends or it waits for input or output. Here the switches are
        fixed so the steps are the same every time. Registers include the program counter, which marks the next
        instruction, and the stack pointer, which marks the top of the thread&apos;s stack.
      </p>
    </Figure>
  )
}
