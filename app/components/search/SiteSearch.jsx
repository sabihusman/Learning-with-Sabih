'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { prepare, search, snippet } from './searchLogic'
import styles from './SiteSearch.module.css'

// The search button and its dialog. The index (every topic's prose, split by heading)
// is fetched the first time the dialog opens and kept for the rest of the visit, so a
// reader who never searches never downloads it. "/" opens the dialog from anywhere
// outside a text field; Escape closes it, as for any native dialog.

let indexPromise = null
function loadIndex() {
  indexPromise ??= fetch('/search-index.json')
    .then((r) => {
      if (!r.ok) throw new Error(`search index: HTTP ${r.status}`)
      return r.json()
    })
    .then(prepare)
    .catch((e) => {
      indexPromise = null
      throw e
    })
  return indexPromise
}

function Excerpt({ text, query }) {
  const { before, after, parts } = snippet(text, query)
  return (
    <span className={styles.excerpt}>
      {before ? '... ' : ''}
      {parts.map((p) => (p.match ? <mark key={p.at}>{p.text}</mark> : <span key={p.at}>{p.text}</span>))}
      {after ? ' ...' : ''}
    </span>
  )
}

function statusMessage(status, query, results) {
  if (status === 'loading') return 'Loading the search index...'
  if (status === 'error') return 'The search index could not be loaded. Check your connection and try again.'
  if (!query.trim()) return 'Search every topic page. Type a word or two.'
  if (results.length === 0) return `Nothing matches "${query.trim()}".`
  return `${results.length} ${results.length === 1 ? 'result' : 'results'}`
}

export default function SiteSearch() {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState(null)
  const [status, setStatus] = useState('idle') // idle | loading | ready | error

  const open = () => {
    const d = dialogRef.current
    if (!d || d.open) return
    d.showModal()
    inputRef.current?.focus()
    if (!rows) {
      setStatus('loading')
      loadIndex()
        .then((r) => {
          setRows(r)
          setStatus('ready')
        })
        .catch(() => setStatus('error'))
    }
  }
  const close = () => dialogRef.current?.close()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = document.activeElement
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      e.preventDefault()
      open()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Up and down arrows move between results; the listener sits on the dialog itself.
  useEffect(() => {
    const d = dialogRef.current
    if (!d) return undefined
    const onListKey = (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const links = [...d.querySelectorAll('[data-result] a')]
      const i = links.indexOf(document.activeElement)
      if (i === -1) return
      e.preventDefault()
      if (e.key === 'ArrowUp' && i === 0) inputRef.current?.focus()
      else links[Math.min(links.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
    }
    d.addEventListener('keydown', onListKey)
    return () => d.removeEventListener('keydown', onListKey)
  }, [])

  const results = useMemo(() => (rows && query.trim() ? search(rows, query) : []), [rows, query])

  const onInputKey = (e) => {
    // a search field's own Escape only clears the text; close the dialog at once instead
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'Enter' && results[0]) {
      e.preventDefault()
      dialogRef.current?.querySelector('[data-result] a')?.click()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      dialogRef.current?.querySelector('[data-result] a')?.focus()
    }
  }

  const message = statusMessage(status, query, results)

  return (
    <>
      <button type="button" className={styles.trigger} onClick={open} aria-haspopup="dialog" aria-keyshortcuts="/" data-testid="search-button">
        Search
      </button>
      <dialog ref={dialogRef} className={styles.dialog} aria-label="Search the site" data-testid="search-dialog">
        <div className={styles.bar}>
          <input
            ref={inputRef}
            type="search"
            className={styles.input}
            placeholder="Search topics"
            aria-label="Search topics"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
            autoComplete="off"
            spellCheck="false"
          />
          <button type="button" className={styles.close} onClick={close}>
            Close
          </button>
        </div>
        <div className={styles.body}>
          <p className={styles.message} role="status" aria-live="polite">
            {message}
          </p>
          {results.length > 0 && (
            <ol className={styles.results}>
              {results.map((r) => (
                <li key={`${r.slug}#${r.id}`} data-result>
                  <Link href={r.first ? `/topics/${r.slug}/` : `/topics/${r.slug}/#${r.id}`} onClick={close} className={styles.link}>
                    <span className={styles.where}>
                      {r.chapter} / {r.topicTitle}
                    </span>
                    {!r.first && <span className={styles.heading}>{r.heading}</span>}
                    <Excerpt text={r.text} query={query} />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </dialog>
    </>
  )
}
