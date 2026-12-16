'use client'

import { useId, useState } from 'react'
import Figure from './Figure'
import { admitRequests, initialBucket, stepBucket } from './rateLimitingData'
import shared from './vizShared.module.css'
import styles from './RateLimitingViz.module.css'

const BURST = 8

function Slider({ label, unit, value, min, max, onChange }) {
  const id = useId()

  return (
    <div className={styles.sliderField}>
      <div className={styles.sliderHeading}>
        <label htmlFor={id}>{label}</label>
        <span aria-hidden="true">{value} {unit}</span>
      </div>
      <input
        id={id}
        className={shared.slider}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={`${value} ${unit}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}

export default function RateLimitingViz() {
  const [sim, setSim] = useState(() => ({ capacity: 6, refillRate: 2, bucket: initialBucket(6) }))
  const { capacity, refillRate, bucket } = sim

  const configure = (settings) => {
    setSim((current) => {
      const next = { ...current, ...settings }
      return { ...next, bucket: initialBucket(next.capacity) }
    })
  }

  const controls = [
    {
      label: 'Step',
      variant: 'primary',
      onClick: () => setSim((current) => ({
        ...current,
        bucket: stepBucket(current.bucket, current.capacity, current.refillRate),
      })),
    },
    {
      label: 'Burst',
      onClick: () => setSim((current) => ({ ...current, bucket: admitRequests(current.bucket, BURST) })),
    },
    { label: 'Reset', onClick: () => configure({}) },
  ]

  const readouts = [
    { label: 'tick', value: bucket.tick },
    { label: 'tokens', value: `${bucket.tokens} of ${capacity}` },
    { label: 'allowed', value: bucket.allowed },
    { label: '429 Too Many Requests', value: bucket.limited },
    { label: 'Retry-After', value: bucket.retryAfterSeconds ?? 'none' },
  ]

  return (
    <Figure
      eyebrow="Rate Limiting"
      title="A token bucket for one client"
      controls={controls}
      readouts={readouts}
      status="Each step advances one second."
      tryThis="Press Burst with the starting settings. Then press Step to see how many of the next requests the refill can cover. Increase the bucket size and try the same burst again."
    >
      <div className={styles.settings}>
        <Slider label="Refill rate" unit="tokens per second" min={1} max={6}
          value={refillRate} onChange={(value) => configure({ refillRate: value })} />
        <Slider label="Bucket size" unit="tokens" min={2} max={12}
          value={capacity} onChange={(value) => configure({ capacity: value })} />
      </div>
      <div className={styles.bucket} aria-hidden="true">
        {Array.from({ length: capacity }, (_, index) => (
          <span key={index} className={styles.slot} data-filled={index < bucket.tokens ? 'true' : undefined} />
        ))}
      </div>
    </Figure>
  )
}
