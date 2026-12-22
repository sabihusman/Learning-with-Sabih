'use client'

import { useState } from 'react'
import Figure from './Figure'
import { CLASS_NAMES, allowedActuals, resolve } from './dispatchData'
import shared from './vizShared.module.css'
import styles from './DispatchLanesViz.module.css'

export default function DispatchLanesViz() {
  const [declared, setDeclared] = useState('Robot')
  const [actual, setActual] = useState('GuardBot')

  const allowed = allowedActuals(declared)
  const result = resolve(declared, actual)

  const pickDeclared = (d) => {
    setDeclared(d)
    // a variable can only hold its own type or a subclass of it
    if (!allowedActuals(d).includes(actual)) setActual(d)
  }

  const status = `${declared} r = new ${actual}(). The compiler sees a ${declared} and picks ${result.overload}. At run time the object is a ${actual}, so ${result.override.method} runs.`

  const readouts = [
    { label: 'declared type of r', value: declared },
    { label: 'actual class of the object', value: actual },
    { label: 'overload chosen (compile time)', value: result.overload },
    { label: 'override that runs (run time)', value: result.override.method },
  ]

  return (
    <Figure
      eyebrow="Polymorphism"
      title="Two decisions, made at two different times"
      status={status}
      readouts={readouts}
      tryThis="Keep the declared type as Robot and change the actual class: which lane changes, and which does not? Then keep the object a GuardBot and change the declared type between Robot and GuardBot. Last, try NightGuardBot, which does not override activate()."
    >
      <div className={shared.group} role="group" aria-label="Declared type of the variable">
        <span className={shared.groupLabel}>declared type</span>
        {CLASS_NAMES.map((c) => (
          <button key={c} type="button" className={shared.btn} aria-pressed={c === declared} onClick={() => pickDeclared(c)}>{c}</button>
        ))}
      </div>
      <div className={shared.group} role="group" aria-label="Actual class of the object">
        <span className={shared.groupLabel}>actual class</span>
        {CLASS_NAMES.map((c) => (
          <button key={c} type="button" className={shared.btn} aria-pressed={c === actual} disabled={!allowed.includes(c)} onClick={() => setActual(c)}>{c}</button>
        ))}
      </div>

      <pre className={styles.code}>{`${declared} r = new ${actual}();
inspect(r);      // overloads: inspect(Robot r), inspect(GuardBot r)
r.activate();    // declared in Robot, overridden in GuardBot and CleaningBot`}</pre>

      <div className={styles.lanes}>
        <div className={styles.lane} data-lane="compile">
          <p className={styles.laneTitle}>Compile time</p>
          <p className={styles.call}>inspect(r)</p>
          <p className={styles.line}>decided by the <strong>declared type</strong>: {declared}</p>
          <p className={styles.answer} data-testid="overload">{result.overload}</p>
          <p className={styles.kind}>overloading</p>
        </div>
        <div className={styles.lane} data-lane="run">
          <p className={styles.laneTitle}>Run time</p>
          <p className={styles.call}>r.activate()</p>
          <p className={styles.line}>decided by the <strong>actual class</strong>: {actual}</p>
          <p className={styles.answer} data-testid="override">{result.override.method}</p>
          <p className={styles.kind}>overriding: prints &quot;{result.override.output}&quot;</p>
        </div>
      </div>

      <p className={shared.caption}>
        Four classes: GuardBot and CleaningBot extend Robot, and NightGuardBot extends GuardBot without overriding
        activate(). Both answers are worked out from that tree by Java&apos;s rules: the overload from the declared
        type, the override by starting at the actual class and moving up. An actual class is greyed out when a
        variable of the declared type could not hold it.
      </p>
    </Figure>
  )
}
