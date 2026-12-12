'use client'

import { useState } from 'react'
import Figure from './Figure'
import { SHAPES, OPERATIONS, operationById, attempt, describe, startTables, priceFacts } from './anomalyData'
import shared from './vizShared.module.css'
import styles from './AnomalyViz.module.css'

const TABLE_NAMES = { wide: 'user_plans', users: 'users', plans: 'plans' }

function rowState(isClash, isChanged) {
  if (isClash) return 'clash'
  return isChanged ? 'changed' : 'plain'
}

function statementText(operation, shape, result) {
  if (!operation) return '-- no statement yet'
  const refused = result.rejected ? `\n-- refused: ${result.rejected}` : ''
  return `${operation.sql[shape]}${refused}`
}

function DataTable({ id, rows, changed, clash }) {
  const cols = Object.keys(rows[0] ?? { '(empty)': '' })
  return (
    <table className={styles.table} data-table={id}>
      <caption>{TABLE_NAMES[id]}</caption>
      <thead>
        <tr>{cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const isChanged = changed.includes(`${id}:${i}`)
          const isClash = clash.includes(row.plan) && 'plan_price' in row
          return (
            <tr key={`${row.user_id ?? row.plan}`} data-state={rowState(isClash, isChanged)}>
              {cols.map((c) => <td key={c}>{String(row[c])}</td>)}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default function AnomalyViz() {
  const [shape, setShape] = useState('wide')
  const [operationId, setOperationId] = useState(null)

  const result = operationId ? attempt(shape, operationId) : null
  const tables = result ? result.tables : startTables(shape)
  const operation = operationId ? operationById(operationId) : null

  const status = result ? describe(result) : 'Pick an operation to try it on this shape.'

  const readouts = [
    { label: 'shape', value: SHAPES.find((s) => s.id === shape).label },
    { label: 'operation', value: operation ? operation.label : 'none yet' },
    { label: 'result', value: result ? (result.anomaly ?? 'no anomaly') : 'none yet' },
    { label: 'plan prices on record', value: priceFacts(tables).join(', ') },
  ]

  return (
    <Figure
      eyebrow="Normalization"
      title="Three operations, two shapes"
      status={status}
      readouts={readouts}
      tryThis="On the wide table, try each of the three operations and read what goes wrong. Then switch to the split shape and try the same three. For each one, find the row or the missing row that makes the difference."
    >
      <div className={shared.group} role="group" aria-label="Shape of the data">
        <span className={shared.groupLabel}>shape</span>
        {SHAPES.map((s) => (
          <button key={s.id} type="button" className={shared.btn} aria-pressed={s.id === shape} onClick={() => setShape(s.id)}>{s.label}</button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Operation">
        <span className={shared.groupLabel}>try</span>
        {OPERATIONS.map((o) => (
          <button key={o.id} type="button" className={shared.btn} aria-pressed={o.id === operationId} onClick={() => setOperationId(o.id)}>{o.label}</button>
        ))}
        <button type="button" className={shared.btn} onClick={() => setOperationId(null)} disabled={!operationId}>Undo</button>
      </div>

      <pre className={styles.sql} data-rejected={result?.rejected ? 'yes' : 'no'}>
        {statementText(operation, shape, result)}
      </pre>

      <div className={styles.tables}>
        {Object.entries(tables).map(([id, rows]) => (
          <DataTable key={id} id={id} rows={rows} changed={result ? result.changed : []} clash={result ? result.clash : []} />
        ))}
      </div>

      <p className={shared.caption}>
        Each operation is carried out on a fresh copy of the rows shown, and the result is worked out from the rows
        before and after: two prices for one plan, a refused row, or a price that is no longer on record. The update
        on the wide table names one row, as an UPDATE whose WHERE clause is too narrow would.
      </p>
    </Figure>
  )
}
