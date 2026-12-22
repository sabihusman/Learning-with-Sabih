'use client'

import { usePathname } from 'next/navigation'
import { sourcesFor } from './registry'
import styles from './TopicSources.module.css'

// The quiet Sources line between a topic's prose and its footer. The topic comes from
// the URL, as in TopicNav. On wide screens the list is always shown; on phones the
// same list sits in a closed disclosure. Only the identifier is linked: DOIs to
// doi.org, arXiv ids to arxiv.org, RFCs to the RFC Editor, and `web` ids (official
// documentation) to their own address, shown by site name. Entries with no identifier
// are not linked at all.

export function idHref(id) {
  if (!id) return null
  if (id.kind === 'doi') return `https://doi.org/${id.value}`
  if (id.kind === 'arxiv') return `https://arxiv.org/abs/${id.value}`
  if (id.kind === 'rfc') return `https://www.rfc-editor.org/rfc/rfc${id.value}`
  if (id.kind === 'web') return id.value
  return null
}

export function idLabel(id) {
  if (id.kind === 'doi') return `doi:${id.value}`
  if (id.kind === 'arxiv') return `arXiv:${id.value}`
  if (id.kind === 'web') return new URL(id.value).hostname.replace(/^www\./, '')
  return `RFC ${id.value}`
}

function Entry({ source }) {
  const { authors, year, title, edition, venue, part, id } = source
  const tail = [venue, part].filter(Boolean).join(', ')
  return (
    <li className={styles.entry}>
      {authors}
      {year ? ` (${year}).` : '.'} <span className={styles.title}>{title}</span>
      {edition ? `, ${edition}` : ''}.{tail ? ' ' : ''}
      {venue && <em>{venue}</em>}
      {venue && part ? ', ' : ''}
      {part}
      {tail ? '.' : ''}
      {id && (
        <>
          {' '}
          <a href={idHref(id)} className={styles.id} rel="noopener noreferrer" target="_blank">
            {idLabel(id)}
          </a>
        </>
      )}
    </li>
  )
}

function List({ sources }) {
  return (
    <ol className={styles.list}>
      {sources.map((s) => (
        <Entry key={`${s.authors}-${s.year}-${s.title}`} source={s} />
      ))}
    </ol>
  )
}

export default function TopicSources() {
  const pathname = usePathname() || ''
  const parts = pathname.split('/').filter(Boolean)
  const data = sourcesFor(parts[parts.length - 1])
  if (!data || data.sources.length === 0) return null

  return (
    <aside className={styles.sources} aria-label={data.label} data-testid="topic-sources">
      <div className={styles.wide}>
        <p className={styles.label}>{data.label}</p>
        <List sources={data.sources} />
      </div>
      <details className={styles.narrow}>
        <summary className={styles.label}>
          {data.label} ({data.sources.length})
        </summary>
        <List sources={data.sources} />
      </details>
    </aside>
  )
}
