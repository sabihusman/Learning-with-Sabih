'use client'

import { useEffect, useId, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './AssessmentDialog.module.css'
import { anchorFor, attemptReducer, inlineRuns, isCorrect, isUntouched, reportHref, scoreOf, startAttempt } from './assessmentLogic'

// The assessment popup. A native <dialog> opened with showModal(): the browser puts
// it in the top layer and makes the page behind it inert (the focus trap), and
// Escape fires `cancel`, which closes it. It is rendered into a portal on
// document.body, outside the topic column, so the column's wide-screen CSS zoom
// does not enlarge it. Focus returns to the opening button on close (the caller
// passes `returnFocus`). It opens on `initial` and reports every change through
// `onChange`, so the caller can keep the attempt while the popup is closed.

function Inline({ text }) {
  return inlineRuns(text).map((r, i) => (r.code ? <code key={i}>{r.text}</code> : <span key={i}>{r.text}</span>))
}

const LETTERS = ['A', 'B', 'C', 'D']

// The option's marker once checked: the right answer, the reader's wrong pick, or none.
function resultOf(checked, isAnswer, chosen) {
  if (!checked) return undefined
  if (isAnswer) return 'right'
  return chosen ? 'wrong' : undefined
}

export default function AssessmentDialog({ topicTitle, slug, questions, initial, onChange, onClose, onComplete, returnFocus }) {
  const dialogRef = useRef(null)
  const promptRef = useRef(null)
  const scoreRef = useRef(null)
  const nextRef = useRef(null)
  const titleId = useId()
  const [state, dispatch] = useReducer(attemptReducer, initial.state)
  const [result, setResult] = useState(initial.result) // { score, newBest } once finished
  const [announce, setAnnounce] = useState('')

  // open as a modal on mount; restore page scroll and focus on unmount
  useEffect(() => {
    const dialog = dialogRef.current
    const opener = returnFocus?.current // captured now: the ref may change before cleanup
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    return () => {
      root.style.overflow = prevOverflow
      if (dialog.open) dialog.close()
      opener?.focus()
    }
  }, [returnFocus])

  useEffect(() => {
    onChange({ state, result })
  }, [onChange, state, result])

  // move focus to the new question, or to the score on the results screen
  useEffect(() => {
    if (state.phase === 'results') scoreRef.current?.focus()
    else if (!state.checked) promptRef.current?.focus()
    else nextRef.current?.focus()
  }, [state.phase, state.index, state.checked])

  const q = questions[state.index]
  const total = questions.length

  const close = () => onClose()
  const onCancel = (e) => {
    e.preventDefault() // let React unmount it, so focus return and scroll restore run
    close()
  }

  const check = (e) => {
    e.preventDefault()
    if (state.selected === null) return
    const right = isCorrect(q, state.selected)
    setAnnounce(
      right
        ? `Correct. ${q.explanation}`
        : `Not quite. The correct answer is: ${q.options[q.answer]}. ${q.explanation}`.replace(/`/g, ''),
    )
    dispatch({ type: 'check' })
  }

  const next = () => {
    setAnnounce('')
    if (state.index === total - 1) {
      const done = onComplete(state.picks)
      setResult(done)
      setAnnounce(`You scored ${done.score} of ${total}.`)
    }
    dispatch({ type: 'next' })
  }

  // Retake after the results, or Start over part way through
  const retake = () => {
    setResult(null)
    setAnnounce('')
    dispatch({ type: 'restart', attempt: startAttempt(questions, state.orders) })
  }

  const goToSection = (title) => (e) => {
    e.preventDefault()
    const id = anchorFor(title)
    close()
    // after the dialog has gone, move to the section and put focus on it
    requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (!el) return
      history.replaceState(null, '', `#${id}`)
      el.scrollIntoView({ block: 'start' })
      el.setAttribute('tabindex', '-1')
      el.focus({ preventScroll: true })
    })
  }

  const report = (questionId) => reportHref({ topicTitle, slug, questionId })

  return createPortal(
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onCancel={onCancel} data-testid="assessment-dialog">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Assessment</p>
          <h2 id={titleId} className={styles.title}>
            {topicTitle}
          </h2>
        </div>
        <button type="button" className={styles.close} onClick={close} aria-label="Close assessment">
          Close
        </button>
      </header>

      {state.phase === 'question' ? (
        <form className={styles.body} onSubmit={state.checked ? (e) => e.preventDefault() : check}>
          <div className={styles.progressRow}>
            <p className={styles.progress} data-testid="assessment-progress">
              Question {state.index + 1} of {total}
            </p>
            {!isUntouched(state) && (
              <button type="button" className={styles.startOver} onClick={retake}>
                Start over
              </button>
            )}
          </div>
          <fieldset className={styles.fieldset} disabled={state.checked}>
            <legend className={styles.prompt} ref={promptRef} tabIndex={-1}>
              <Inline text={q.prompt} />
            </legend>
            {state.orders[state.index].map((opt, d) => {
              const chosen = state.selected === opt
              const isAnswer = opt === q.answer
              let mark = ''
              if (state.checked && isAnswer) mark = chosen ? 'Your answer, correct' : 'Correct answer'
              else if (state.checked && chosen) mark = 'Your answer'
              return (
                <label
                  key={opt}
                  className={styles.option}
                  data-chosen={chosen || undefined}
                  data-result={resultOf(state.checked, isAnswer, chosen)}
                  data-testid={`assessment-option-${d}`}
                >
                  <input
                    type="radio"
                    name={`q-${q.id}`}
                    value={opt}
                    checked={chosen}
                    onChange={() => dispatch({ type: 'select', option: opt })}
                  />
                  <span className={styles.letter} aria-hidden="true">
                    {LETTERS[d]}
                  </span>
                  <span className={styles.optionText}>
                    <span>
                      <Inline text={q.options[opt]} />
                    </span>
                    {mark && <span className={styles.mark}>{mark}</span>}
                  </span>
                </label>
              )
            })}
          </fieldset>

          {state.checked && (
            <div className={styles.feedback} data-testid="assessment-feedback">
              <p className={styles.verdict}>{isCorrect(q, state.selected) ? 'Correct.' : 'Not quite.'}</p>
              <p className={styles.explanation}>
                <Inline text={q.explanation} />
              </p>
            </div>
          )}

          <div className={styles.actions}>
            {state.checked ? (
              <button type="button" className={styles.primary} onClick={next} ref={nextRef}>
                {state.index === total - 1 ? 'See results' : 'Next question'}
              </button>
            ) : (
              <button type="submit" className={styles.primary} disabled={state.selected === null}>
                Check answer
              </button>
            )}
          </div>

          <p className={styles.footer}>
            A self-check: nothing is recorded except in this browser.{' '}
            <a href={report(q.id)} className={styles.report}>
              Report a problem with this question
            </a>
          </p>
        </form>
      ) : (
        <div className={styles.body}>
          <p className={styles.score} ref={scoreRef} tabIndex={-1} data-testid="assessment-score">
            You scored {result?.score ?? scoreOf(questions, state.picks)} of {total}.
            {result?.newBest && <span className={styles.best}> Your best on this topic.</span>}
          </p>
          <ol className={styles.review}>
            {questions.map((qq, i) => {
              const pick = state.picks[i]
              const right = isCorrect(qq, pick)
              return (
                <li key={qq.id} className={styles.reviewItem} data-result={right ? 'right' : 'wrong'}>
                  <p className={styles.reviewPrompt}>
                    <Inline text={qq.prompt} />
                  </p>
                  <p className={styles.reviewLine}>
                    <span className={styles.reviewLabel}>{right ? 'Correct' : 'Your answer'}</span>{' '}
                    <Inline text={qq.options[pick]} />
                  </p>
                  {!right && (
                    <p className={styles.reviewLine}>
                      <span className={styles.reviewLabel}>Correct answer</span> <Inline text={qq.options[qq.answer]} />
                    </p>
                  )}
                  <p className={styles.explanation}>
                    <Inline text={qq.explanation} />
                  </p>
                  <p className={styles.reviewLinks}>
                    <a href={`#${anchorFor(qq.section)}`} onClick={goToSection(qq.section)}>
                      Review: {qq.section}
                    </a>
                    <a href={report(qq.id)} className={styles.report}>
                      Report a problem
                    </a>
                  </p>
                </li>
              )
            })}
          </ol>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={retake}>
              Retake
            </button>
            <button type="button" className={styles.secondary} onClick={close}>
              Close
            </button>
          </div>
        </div>
      )}

      <p className={styles.srOnly} aria-live="polite" data-testid="assessment-live">
        {announce}
      </p>
    </dialog>,
    document.body,
  )
}
