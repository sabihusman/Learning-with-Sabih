import shared from './vizShared.module.css'
import styles from './StepSlider.module.css'

// A labelled whole-number slider with its value and unit on the right, used by
// the tick-by-tick figures (Message Queues, Circuit Breaker). Wrap a set of
// them in <StepSliders> for the responsive grid.
export function StepSliders({ children }) {
  return <div className={styles.sliders}>{children}</div>
}

export default function StepSlider({ id, label, unit, value, range, step = 1, onChange }) {
  return (
    <div className={styles.sliderRow}>
      <label htmlFor={id} className={styles.sliderLabel}>
        <span>{label}</span>
        <span className={styles.sliderValue}>{`${value} ${unit}`}</span>
      </label>
      <input
        id={id}
        className={shared.slider}
        type="range"
        min={range[0]}
        max={range[1]}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}
