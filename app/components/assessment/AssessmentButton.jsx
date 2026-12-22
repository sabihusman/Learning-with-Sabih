'use client'

import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import AssessmentDialog from './AssessmentDialog'
import styles from './AssessmentButton.module.css'
import { ASSESSMENTS, hasAssessment } from './registry'
import {
  QUESTIONS_PER_TOPIC,
  draftQuestion,
  loadDraft,
  loadRecord,
  noteCompleted,
  noteStarted,
  saveDraft,
  saveRecord,
  startAttempt,
} from './assessmentLogic'

// The "Take assessment" button in the topic footer, centered between Previous and
// Next. It renders nothing for a topic without questions (D4). Its questions load
// only when it is pressed. Once a reader has finished an attempt, a second line
// shows their best score, read from this browser only (D6).
//
// Closing the popup keeps the attempt: a reader can go back to a figure and carry on
// from the same question. An unfinished attempt is also saved in this browser, so it
// survives a reload; finished results are kept only while the page is open.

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

// Keyed by topic: the footer stays mounted when a reader moves to another topic, and
// one topic's questions and attempt must not carry over to the next.
export default function AssessmentButton({ slug, topicTitle }) {
  return hasAssessment(slug) ? <TopicAssessment key={slug} slug={slug} topicTitle={topicTitle} /> : null
}

function TopicAssessment({ slug, topicTitle }) {
  const buttonRef = useRef(null)
  const best = useSyncExternalStore(
    subscribe,
    () => loadRecord(slug, storage()).best,
    () => null,
  )
  const resumeAt = useSyncExternalStore(
    subscribe,
    () => draftQuestion(slug, storage()),
    () => null,
  )
  const latest = useRef(null) // the attempt as last shown, { state, result }
  const [initial, setInitial] = useState(null) // what the popup opens with
  const [questions, setQuestions] = useState(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const start = async () => {
    if (loading) return
    setLoading(true)
    try {
      const data = questions ?? (await ASSESSMENTS[slug]()).default.questions
      setQuestions(data)
      const draft = latest.current ? null : loadDraft(slug, data, storage())
      if (!latest.current && !draft) save(slug, noteStarted(loadRecord(slug, storage())))
      setInitial(latest.current ?? { state: draft ?? startAttempt(data), result: null })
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

  const keep = useCallback(
    (attempt) => {
      latest.current = attempt
      saveDraft(slug, questions, attempt.state, storage())
      window.dispatchEvent(new Event(CHANGE_EVENT))
    },
    [slug, questions],
  )

  const lines = []
  if (resumeAt !== null) lines.push(`Question ${resumeAt} of ${QUESTIONS_PER_TOPIC}`)
  if (best !== null && best !== undefined) lines.push(`Best ${best} of ${QUESTIONS_PER_TOPIC}`)
  if (lines.length === 0) lines.push(`${QUESTIONS_PER_TOPIC} questions`)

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
        <span className={styles.label}>{resumeAt === null ? 'Take assessment' : 'Continue assessment'}</span>
        {lines.map((line) => (
          <span key={line} className={styles.sub}>
            {line}
          </span>
        ))}
      </button>
      {open && questions && (
        <AssessmentDialog
          topicTitle={topicTitle}
          slug={slug}
          questions={questions}
          initial={initial}
          onChange={keep}
          onClose={() => setOpen(false)}
          onComplete={complete}
          returnFocus={buttonRef}
        />
      )}
    </>
  )
}
