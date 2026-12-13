'use client'

import { useState } from 'react'
import Figure from './Figure'
import { COLUMNS, MODES, PRESETS, PREFIX, inputSpan, leakedRows, runLookup } from './sqlInjectionData'
import shared from './vizShared.module.css'
import styles from './SqlInjectionViz.module.css'

// The query text, with the reader's input marked character by character: read as a
// value inside a string, or read as code.
function UnsafeSql({ sql, input, roles }) {
  const [start, end] = inputSpan(input)
  const chars = [...sql.slice(start, end)]
  return (
    <pre className={styles.sql} data-testid="sql-text">
      {sql.slice(0, start)}
      <span className={styles.input}>
        {chars.map((c, i) => (
          <span key={`${i}-${c}`} className={styles.char} data-role={roles ? roles[i] : 'unknown'}>
            {c}
          </span>
        ))}
      </span>
      {sql.slice(end)}
    </pre>
  )
}

function SafeSql({ sql, bound }) {
  return (
    <>
      <pre className={styles.sql} data-testid="sql-text">
        {sql}
      </pre>
      <p className={styles.bound}>
        sent separately as the value for <code>?</code>: <span className={styles.boundValue}>{JSON.stringify(bound)}</span>
      </p>
    </>
  )
}

export default function SqlInjectionViz() {
  const [input, setInput] = useState('ana')
  const [mode, setMode] = useState('unsafe')

  const result = runLookup(input, mode)
  const leaked = result.error ? [] : leakedRows(input, result.rows)
  const codeChars = result.roles ? result.roles.filter((r) => r === 'code' || r === 'comment').length : 0

  let status
  if (result.error) status = `The database rejects the query: ${result.error}.`
  else if (leaked.length > 0) status = `The query returned ${result.rows.length} rows, ${leaked.length} of them not this customer's paid orders. Part of the input was read as code.`
  else if (result.rows.length === 0) status = `No customer is named ${JSON.stringify(input)}, so no rows come back.`
  else status = `The query returned this customer's ${result.rows.length} paid ${result.rows.length === 1 ? 'order' : 'orders'}.`

  const readouts = [
    { label: 'query built by', value: MODES.find((m) => m.id === mode).label.toLowerCase() },
    { label: 'rows returned', value: result.error ? 'error' : result.rows.length },
    { label: 'rows that should not show', value: result.error ? 'none' : leaked.length },
    { label: 'input characters read as code', value: mode === 'safe' ? 0 : result.roles ? codeChars : 'query rejected' },
  ]

  return (
    <Figure
      eyebrow="Security"
      title="Input that becomes code"
      status={status}
      readouts={readouts}
      tryThis="Try each preset with the input pasted into the text, and read which characters turn red. Then switch to the placeholder and try the same four. Finally type a customer name of your own with a quote in it."
    >
      <div className={shared.group} role="group" aria-label="How the query is built">
        {MODES.map((m) => (
          <button key={m.id} type="button" className={shared.btn} aria-pressed={m.id === mode} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Try an input">
        <span className={shared.groupLabel}>try</span>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className={shared.btn} aria-pressed={p.input === input} onClick={() => setInput(p.input)}>
            {p.label}
          </button>
        ))}
      </div>
      <label className={styles.field}>
        <span className={shared.groupLabel}>customer name</span>
        <input className={styles.textInput} type="text" value={input} maxLength={60} spellCheck="false" autoComplete="off" onChange={(e) => setInput(e.target.value)} />
      </label>

      <p className={styles.sectionLabel}>{mode === 'safe' ? 'what the application sends' : 'what the database receives'}</p>
      {mode === 'safe' ? <SafeSql sql={result.sql} bound={result.bound} /> : <UnsafeSql sql={result.sql} input={input} roles={result.roles} />}
      {mode === 'unsafe' && (
        <div className={shared.legend}>
          <span className={shared.legendItem}>
            <span className={`${styles.key} ${styles.keyData}`} />
            input read as a value
          </span>
          <span className={shared.legendItem}>
            <span className={`${styles.key} ${styles.keyCode}`} />
            input read as code
          </span>
        </div>
      )}

      <p className={styles.sectionLabel}>rows returned</p>
      <div className={`${shared.scroll} ${styles.results}`}>
        {result.error ? (
          <p className={styles.error} data-testid="sql-error">
            Syntax error: {result.error}.
          </p>
        ) : (
          <table className={styles.table} data-testid="sql-rows">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c} scope="col">{c}</th>
                ))}
                <th scope="col">paid</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={r.id} data-leak={leaked.includes(r) ? 'yes' : 'no'}>
                  {COLUMNS.map((c) => (
                    <td key={c}>{r[c]}</td>
                  ))}
                  <td>{r.paid ? 'yes' : 'no'}</td>
                </tr>
              ))}
              {result.rows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className={styles.empty}>
                    no rows
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <p className={shared.caption}>
        The query runs against a seven-row table. In the first mode the input is pasted into the query text, and the
        text is then tokenized and evaluated as a database would read it, with strings, AND binding tighter than OR, and
        -- comments; nothing about the attacks is scripted. In the second mode the text is fixed and the input is
        compared as one value. The query starts <code>{PREFIX.trim()}</code>.
      </p>
    </Figure>
  )
}
