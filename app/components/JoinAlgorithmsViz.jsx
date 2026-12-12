'use client'

import { useMemo, useState } from 'react'
import Figure from './Figure'
import { CUSTOMERS, ORDERS, ORDERS_SORTED, ALGORITHMS, SCALE, algorithmById, buildFrames, workAtScale } from './joinAlgoData'
import shared from './vizShared.module.css'
import styles from './JoinAlgorithmsViz.module.css'

const num = (x) => x.toLocaleString('en-US')

export default function JoinAlgorithmsViz() {
  const [algorithm, setAlgorithm] = useState('nested')
  const [step, setStep] = useState(0)

  const frames = useMemo(() => buildFrames(algorithm), [algorithm])
  const f = step > 0 ? frames[step - 1] : null
  const done = step >= frames.length
  const info = algorithmById(algorithm)
  // a merge join reads the orders in customer order; the other two read them as stored
  const orders = algorithm === 'merge' && f ? ORDERS_SORTED : ORDERS

  const pick = (id) => {
    setAlgorithm(id)
    setStep(0)
  }

  const controls = [
    { label: 'Step', onClick: () => setStep((s) => Math.min(frames.length, s + 1)), disabled: done, variant: 'primary' },
    { label: 'Run to the end', onClick: () => setStep(frames.length), disabled: done },
    { label: 'Reset', onClick: () => setStep(0), disabled: step === 0 },
  ]

  const status = f ? f.status : `${info.label}: step through to join ${ORDERS.length} orders to ${CUSTOMERS.length} customers.`

  const readouts = [
    { label: 'algorithm', value: info.label },
    { label: 'work so far', value: `${f ? f.work : 0} ${info.unit}` },
    { label: 'joined rows so far', value: f ? f.output.length : 0 },
    { label: `the same join at ${num(SCALE.orders)} orders and ${num(SCALE.customers)} customers`, value: num(workAtScale(algorithm, SCALE.orders, SCALE.customers)) },
  ]

  const orderState = (i) => {
    if (!f || f.order === undefined) return 'idle'
    if (i === f.order) return f.match ? 'match' : 'current'
    return i < f.order ? 'done' : 'idle'
  }
  const customerState = (i) => {
    if (!f) return 'idle'
    if (f.customer === i) return f.phase === 'build' ? 'current' : f.match ? 'match' : 'current'
    return 'idle'
  }

  return (
    <Figure
      eyebrow="Planning"
      title="Three ways to carry out one join"
      controls={controls}
      status={status}
      readouts={readouts}
      tryThis="Step through Nested loop for the first order, then press Run to the end and note the work. Do the same for Hash join and Merge join. Which does the least work here, and which falls furthest behind on the larger tables in the last readout?"
    >
      <div className={shared.group} role="group" aria-label="Join algorithm">
        {ALGORITHMS.map((a) => (
          <button key={a.id} type="button" className={shared.btn} aria-pressed={a.id === algorithm} onClick={() => pick(a.id)}>{a.label}</button>
        ))}
      </div>

      <div className={styles.tables}>
        <table className={styles.table}>
          <caption>{algorithm === 'merge' && f ? 'orders, sorted by customer' : 'orders, as stored'}</caption>
          <thead>
            <tr><th scope="col">id</th><th scope="col">customer_id</th></tr>
          </thead>
          <tbody>
            {orders.map((o, i) => (
              <tr key={o.id} data-table="orders" data-state={orderState(i)}>
                <td>{o.id}</td>
                <td>{o.customer}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table className={styles.table}>
          <caption>customers</caption>
          <thead>
            <tr><th scope="col">id</th><th scope="col">name</th><th scope="col">{algorithm === 'hash' ? 'in hash table' : ''}</th></tr>
          </thead>
          <tbody>
            {CUSTOMERS.map((c, i) => (
              <tr key={c.id} data-table="customers" data-state={customerState(i)}>
                <td>{c.id}</td>
                <td>{c.name}</td>
                <td>{algorithm === 'hash' && f && i < f.built ? 'yes' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className={styles.output}>
          <p className={styles.outputTitle}>joined rows</p>
          <ol className={styles.outputList}>
            {(f ? f.output : []).map((row) => (
              <li key={row}>{row}</li>
            ))}
          </ol>
        </div>
      </div>

      <p className={shared.caption}>
        Each algorithm runs on these two tables and the work is counted as it goes: one unit per comparison, hash
        insert or hash lookup. The count for the larger tables uses the same rule. Merge join&apos;s count leaves out
        the cost of sorting, which is nothing when an index already supplies the rows in order.
      </p>
    </Figure>
  )
}
