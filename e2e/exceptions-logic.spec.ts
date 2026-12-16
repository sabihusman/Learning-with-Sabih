import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { listing, trace } from '../app/components/exceptionsData'

// Logic checks for the exceptions figure, then the figure.

const lines = (contents: string | null, catchNumber = false) => trace({ contents, catchNumber }).events.map((e) => e.line)

test.describe('exceptions', () => {
  test('a normal run returns through every frame and runs finally once', () => {
    const t = trace({ contents: '42', catchNumber: false })
    expect(t.crashed).toBeNull()
    expect(lines('42')).toEqual(['m2', 'm3', 'l2', 'l4', 'r2', 'l5', 'p2', 'l7', 'm4', 'm8'])
    expect(t.events.at(-1)!.output).toEqual(['loaded', 'done'])
    expect(t.events.some((e) => e.unwinding)).toBe(false)
  })

  test('a missing file: IOException passes through loadConfig, finally runs, main catches it', () => {
    const t = trace({ contents: null, catchNumber: false })
    expect(t.crashed).toBeNull()
    expect(lines(null)).toEqual(['m2', 'm3', 'l2', 'l4', 'r2', 'l4', 'l7', 'm6', 'm8'])
    expect(t.events.at(-1)!.output).toEqual(['using defaults', 'done'])
    const fin = t.events.find((e) => e.line === 'l7')!
    expect([fin.unwinding, fin.stack]).toEqual([true, ['main', 'loadConfig']])
  })

  test('"abc": NumberFormatException finds no catch and the program stops; a second catch handles it', () => {
    const t = trace({ contents: 'abc', catchNumber: false })
    expect(t.crashed).toBe('NumberFormatException')
    expect(lines('abc')).toEqual(['m2', 'm3', 'l2', 'l4', 'r2', 'l5', 'p2', 'l5', 'l7', 'm5', null])
    expect(t.events.at(-1)!.output).toEqual([])
    expect(t.events.at(-1)!.note).toContain('Exception in thread "main" java.lang.NumberFormatException: For input string: "abc"')

    const handled = trace({ contents: 'abc', catchNumber: true })
    expect(handled.crashed).toBeNull()
    expect(handled.events.at(-1)!.output).toEqual(['bad number, using defaults', 'done'])
    expect(listing(true).map((l) => l.id)).toContain('m5b')
  })
})

test.describe('the figure', () => {
  test('runs the three files, with and without the second catch', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/exceptions/')
    await expect(readoutValue(page, 'program')).toHaveText('not started')
    await step.click()
    await expect(readoutValue(page, 'call stack')).toHaveText('main')
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'program')).toHaveText('finished normally')
    await expect(readoutValue(page, 'output')).toHaveText('loaded, done')

    await fig.getByRole('button', { name: 'file missing (IOException)' }).click()
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'output')).toHaveText('using defaults, done')

    await fig.getByRole('button', { name: 'file holds "abc" (NumberFormatException)' }).click()
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'program')).toHaveText('crashed: NumberFormatException')
    await expect(fig.getByTestId('console')).toContainText('Exception in thread "main"')

    await fig.getByRole('button', { name: 'also catch NumberFormatException' }).click()
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'program')).toHaveText('finished normally')
    await expect(readoutValue(page, 'output')).toHaveText('bad number, using defaults, done')
  })

  test('links both ways with Recursion and Inheritance', async ({ page }) => {
    await page.goto('/topics/exceptions/')
    for (const href of ['/topics/recursion/', '/topics/inheritance/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/recursion/', '/topics/inheritance/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/exceptions/"]')).toHaveCount(1)
    }
  })
})
