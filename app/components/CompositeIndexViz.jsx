'use client'

import { useState } from 'react'
import Figure from './Figure'
import { ENTRIES, QUERIES, queryById, runQuery } from './compositeIndexData'
import shared from './vizShared.module.css'
import styles from './CompositeIndexViz.module.css'
import indexStyles from './IndexViz.module.css'

export default function CompositeIndexViz() {
  const [queryId, setQueryId] = useState(QUERIES[0].id)
  const query = queryById(queryId)
  const result = runQuery(query)

  const status = result.canJump
    ? `The query tests last_name, the index's first column, so its matches sit together. The lookup jumps to the first and reads ${result.read.length} of ${ENTRIES.length} entries.`
    : `The query does not test last_name, so its matches are scattered through the index. Every one of the ${ENTRIES.length} entries has to be read.`

  const readouts = [
    { label: 'can jump to the first match', value: result.canJump ? 'yes' : 'no' },
    { label: 'index entries read', value: `${result.read.length} of ${ENTRIES.length}` },
    { label: 'entries that match', value: result.matched.length },
    { label: 'matches sit together', value: result.contiguous ? 'yes' : 'no' },
  ]

  const stateOf = (pos) => {
    if (result.matched.includes(pos)) return 'match'
    return result.read.includes(pos) ? 'read' : 'skipped'
  }

  return (
    <Figure
      eyebrow="Indexing"
      title="An index on two columns"
      status={status}
      readouts={readouts}
      tryThis="Try each query and look at where the matching entries fall in the index. For which one are they not next to each other, and what does that cost?"
    >
      <div className={shared.group} role="group" aria-label="Query">
        <span className={shared.groupLabel}>where</span>
        {QUERIES.map((q) => (
          <button key={q.id} type="button" className={shared.btn} aria-pressed={q.id === queryId} onClick={() => setQueryId(q.id)}>{q.label}</button>
        ))}
      </div>

      <div className={shared.scroll}>
        <table className={styles.table}>
          <caption className={styles.tableCaption}>index on (last_name, first_name), in index order</caption>
          <thead>
            <tr>
              <th scope="col">last_name</th>
              <th scope="col">first_name</th>
              <th scope="col">row</th>
              <th scope="col">this query</th>
            </tr>
          </thead>
          <tbody>
            {ENTRIES.map((e, pos) => {
              const state = stateOf(pos)
              return (
                <tr key={e.id} data-state={state}>
                  <td>{e.last}</td>
                  <td>{e.first}</td>
                  <td>{e.id}</td>
                  <td>{state === 'match' ? 'match' : state === 'read' ? 'read, no match' : 'not read'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <pre className={indexStyles.sql}>{`SELECT * FROM people WHERE ${query.where};`}</pre>

      <p className={shared.caption}>
        Twelve entries, sorted by last name and then by first name within a last name. A lookup that can jump reads
        the matching entries and one more, the first that fails the test, which is how it knows to stop. The jump
        itself goes through the tree and is not counted here.
      </p>
    </Figure>
  )
}
