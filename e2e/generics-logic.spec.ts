import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { SCENARIOS, check, code, isSubtype, outcome } from '../app/components/genericsData'

// Logic checks for the generics figure, then the figure.

const byId = (id: string) => SCENARIOS.find((s) => s.id === id)!

test.describe('generics', () => {
  test('subtyping of the element types', () => {
    expect(isSubtype('Integer', 'Number')).toBe(true)
    expect(isSubtype('String', 'Object')).toBe(true)
    expect(isSubtype('Integer', 'String')).toBe(false)
  })

  test('raw List compiles with two warnings and fails at the cast on line 4', () => {
    const o = outcome(byId('raw'))
    expect(o.compiled).toBe(true)
    expect(o.warnings).toBe(2)
    expect(o.crash).toBe(3)
    expect(o.run[3].note).toContain('ClassCastException')
    expect(code(byId('raw').statements[3])).toBe('String s = (String) names.get(1);')
  })

  test('List<String> refuses names.add(42) on line 3 and never runs', () => {
    const o = outcome(byId('typed'))
    expect(o.compiled).toBe(false)
    expect(o.firstError).toBe(2)
    expect(o.verdicts[2].message).toBe('incompatible types: int cannot be converted to String')
    expect(o.run).toHaveLength(0)
  })

  test('the fixed list runs clean, invariance is a compile error, erasure gives one class', () => {
    const fixed = outcome(byId('fixed'))
    expect([fixed.compiled, fixed.warnings, fixed.crash]).toEqual([true, 0, -1])
    expect(fixed.run[3].note).toBe('s = "Grace"')
    const inv = outcome(byId('invariant'))
    expect([inv.compiled, inv.firstError]).toEqual([false, 1])
    expect(inv.verdicts[1].message).toBe('incompatible types: List<Integer> cannot be converted to List<Number>')
    const er = outcome(byId('erasure'))
    expect(er.run[2].note).toContain('true')
    expect(check(byId('erasure').statements).every((v) => v.level === 'ok')).toBe(true)
  })
})

test.describe('the figure', () => {
  test('compiles, then runs; and stops at the compiler for List<String>', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/generics/')
    await expect(readoutValue(page, 'compiler')).toHaveText('not yet')
    await step.click()
    await expect(readoutValue(page, 'compiler')).toHaveText('ok, 2 warnings')
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'run')).toHaveText('exception on line 4')
    await expect(readoutValue(page, 'casts written')).toHaveText('1')
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: 'List<String>', exact: true }).click()
    await step.click()
    await expect(readoutValue(page, 'compiler')).toHaveText('error on line 3')
    await expect(readoutValue(page, 'run')).toHaveText('never runs')
    await expect(readoutValue(page, 'casts written')).toHaveText('0')
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: 'List<String>, fixed' }).click()
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'run')).toHaveText('finished')
  })

  test('links both ways with Polymorphism and Abstract Classes and Interfaces', async ({ page }) => {
    await page.goto('/topics/generics/')
    for (const href of ['/topics/polymorphism/', '/topics/abstract-classes-and-interfaces/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/polymorphism/', '/topics/abstract-classes-and-interfaces/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/generics/"]')).toHaveCount(1)
    }
  })
})
