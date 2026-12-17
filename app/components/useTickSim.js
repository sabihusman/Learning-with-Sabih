import { useState } from 'react'
import { usePacedInterval } from './usePacedInterval'

// State shared by the tick-by-tick figures: the settings, the simulation, and
// Step / Run / Reset. `step(sim, settings)` must be pure; the run stops at maxTick,
// or when `isDone(sim)` says so for a simulation that ends by itself.
export function useTickSim({ defaults, initialState, step, maxTick, playMs, isDone = (s) => s.tick >= maxTick }) {
  const [settings, setSettings] = useState(defaults)
  const [sim, setSim] = useState(initialState)
  const [playing, setPlaying] = useState(false)

  const done = isDone(sim)
  const advance = () => setSim((s) => (isDone(s) ? s : step(s, settings)))
  usePacedInterval(playing && !done, playMs, advance)

  const set = (key) => (value) => setSettings((p) => ({ ...p, [key]: value }))
  const togglePlay = () => setPlaying((p) => !p)
  const reset = () => {
    setPlaying(false)
    setSim(initialState())
  }

  return { settings, set, sim, setSim, playing: playing && !done, done, advance, togglePlay, reset }
}
