import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { SCHEDULE, processOf, stateAt } from '../app/components/runCodeData'

// Logic checks for the processes-and-threads figure, then the figure.

test.describe('the schedule', () => {
  test('threads share the heap; another process has its own', () => {
    expect(stateAt(1).state.count).toEqual({ A: 1, B: 0 })
    expect(stateAt(3).state.count).toEqual({ A: 2, B: 0 })
    expect(stateAt(3).last!.text).toContain('reads count = 1')
    expect(stateAt(5).state.count).toEqual({ A: 2, B: 1 })
    expect(stateAt(5).last!.text).toContain('reads count = 0')
  })

  test('each thread has its own stack', () => {
    expect(stateAt(SCHEDULE.length).state.local).toEqual({ T1: 1, T2: 1, B1: 0 })
  })

  test('switches: within a process keeps the memory map, between processes changes it', () => {
    const end = stateAt(SCHEDULE.length).state
    expect(end.switches).toEqual({ thread: 2, process: 2 })
    for (let n = 1; n <= SCHEDULE.length; n += 1) {
      const ev = SCHEDULE[n - 1]
      if (ev.kind !== 'switch') continue
      const from = stateAt(n - 1).state.running
      const text = stateAt(n).last!.text
      if (processOf(from) === processOf(ev.to)) expect(text).toContain('memory map stays the same')
      else expect(text).toContain('memory map changes')
    }
  })

  test('only one thread is on the core, and the others are saved or not started', () => {
    for (let n = 0; n <= SCHEDULE.length; n += 1) {
      const regs = Object.values(stateAt(n).state.regs)
      expect(regs.filter((r) => r === 'on the core')).toHaveLength(1)
    }
  })
})

test.describe('the figure', () => {
  test('steps, goes back and resets', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/how-computers-run-code/')
    // the main button names what it will do next
    const step = fig.getByRole('button', { name: /^(Run line|Switch)$/ })
    await expect(readoutValue(page, 'on the core')).toHaveText('T1 (process A)')
    await expect(step).toHaveText('Run line')
    await step.click()
    await expect(readoutValue(page, "process A's count")).toHaveText('1')
    await expect(step).toHaveText('Switch')
    await step.click()
    await expect(readoutValue(page, 'on the core')).toHaveText('T2 (process A)')
    await expect(fig.getByTestId('regs-T1')).toHaveText('saved')
    await step.click()
    await expect(readoutValue(page, "process A's count")).toHaveText('2')
    await step.click()
    await step.click()
    await expect(readoutValue(page, "process B's count")).toHaveText('1')
    await expect(readoutValue(page, "process A's count")).toHaveText('2')
    await expect(readoutValue(page, 'switches between processes')).toHaveText('1')
    for (let i = 0; i < 4; i += 1) await step.click()
    await expect(fig.getByTestId('local-T1')).toContainText('1')
    await expect(fig.getByTestId('local-T2')).toContainText('1')
    await expect(fig.getByTestId('local-B1')).toContainText('0')
    await expect(step).toBeDisabled()
    await fig.getByRole('button', { name: 'Back' }).click()
    await expect(fig.getByTestId('local-T2')).toContainText('0')
    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'step')).toHaveText('0 of 9')
  })

  test('links both ways with Race Conditions and Deadlock', async ({ page }) => {
    await page.goto('/topics/how-computers-run-code/')
    for (const href of ['/topics/race-conditions/', '/topics/deadlock/', '/topics/recursion/', '/topics/constructors-and-the-heap/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeVisible()
    }
    for (const path of ['/topics/race-conditions/', '/topics/deadlock/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/how-computers-run-code/"]')).toHaveCount(1)
    }
  })
})
