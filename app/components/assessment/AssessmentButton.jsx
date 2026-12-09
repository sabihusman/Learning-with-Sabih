'use client'

import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import AssessmentDialog from './AssessmentDialog'
import styles from './AssessmentButton.module.css'
import { ASSESSMENTS, hasAssessment } from './registry'
import { QUESTIONS_PER_TOPIC, loadRecord, noteCompleted, noteStarted, saveRecord } from './assessmentLogic'

// The "Take assessment" button in the topic footer, centered between Previous and
// Next. It renders nothing for a topic without questions (D4). Its questions load
// only when it is pressed. Once a reader has finished an attempt, a second line
// shows their best score, read from this browser only (D6).

const CHANGE_EVENT = 'assessmentchange'

const storage = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// The best score is read as an external store over localStorage (the pattern the
// text-size control uses), so the label reflects this browser's progress without a
// setState-in-effect, and the server render (no score) never mismatches.
function subscribe(callback) {
  window.addEventListener('storage', callback)
  window.addEventListener(CHANGE_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(CHANGE_EVENT, callback)
  }
}

const save = (slug, record) => {
  saveRecord(slug, record, storage())
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export default function AssessmentButton({ slug, topicTitle }) {
  const buttonRef = useRef(null)
  const best = useSyncExternalStore(
    subscribe,
    () => loadRecord(slug, storage()).best,
    () => null,
  )
  const [questions, setQuestions] = useState(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const start = async () => {
    if (loading) return
    setLoading(true)
    try {
      const data = questions ?? (await ASSESSMENTS[slug]()).default.questions
      setQuestions(data)
      save(slug, noteStarted(loadRecord(slug, storage())))
      setOpen(true)
    } finally {
      setLoading(false)
    }
  }

  const complete = useCallback(
    (picks) => {
      const current = loadRecord(slug, storage())
      const { record: next, score, newBest } = noteCompleted(current, questions, picks)
      save(slug, next)
      return { score, newBest }
    },
    [slug, questions],
  )

  if (!hasAssessment(slug)) return null

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        onClick={start}
        aria-haspopup="dialog"
        data-testid="assessment-button"
      >
        <span className={styles.label}>Take assessment</span>
        <span className={styles.sub}>
          {best === null || best === undefined ? `${QUESTIONS_PER_TOPIC} questions` : `Best ${best} of ${QUESTIONS_PER_TOPIC}`}
        </span>
      </button>
      {open && questions && (
        <AssessmentDialog
          topicTitle={topicTitle}
          slug={slug}
          questions={questions}
          onClose={() => setOpen(false)}
          onComplete={complete}
          returnFocus={buttonRef}
        />
      )}
    </>
  )
}
