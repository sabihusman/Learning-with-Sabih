import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { CLASS_NAMES, allowedActuals, chooseOverload, chooseOverride, isAllowed } from '../app/components/dispatchData'

// Checks for the compile-time and run-time lanes on the Polymorphism page (item 57,
// part 3).

test('the overload follows the declared type and ignores the object', () => {
  for (const declared of CLASS_NAMES) {
    const picks = new Set(allowedActuals(declared).map(() => chooseOverload(declared)))
    expect(picks.size).toBe(1)
  }
  expect(CLASS_NAMES.map(chooseOverload)).toEqual(['inspect(Robot r)', 'inspect(GuardBot r)', 'inspect(Robot r)', 'inspect(GuardBot r)'])
})

test('the override follows the actual class and ignores the declared type', () => {
  expect(CLASS_NAMES.map((c) => chooseOverride(c).method)).toEqual(['Robot.activate()', 'GuardBot.activate()', 'CleaningBot.activate()', 'GuardBot.activate()'])
})

test('a variable holds its own type or a subclass, never a sibling or a parent', () => {
  expect(allowedActuals('Robot')).toEqual(CLASS_NAMES)
  expect(allowedActuals('GuardBot')).toEqual(['GuardBot', 'NightGuardBot'])
  expect([isAllowed('GuardBot', 'CleaningBot'), isAllowed('GuardBot', 'Robot')]).toEqual([false, false])
})

test('figure: changing the object moves only the run-time lane', async ({ page }) => {
  const { fig } = await openFigure(page, '/topics/polymorphism/', 1)
  const overload = fig.getByTestId('overload')
  const override = fig.getByTestId('override')
  const pick = (group: string, name: string) => fig.getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click()
  await expect(overload).toHaveText('inspect(Robot r)')
  await expect(override).toHaveText('GuardBot.activate()')

  await pick('Actual class of the object', 'CleaningBot')
  await expect(overload).toHaveText('inspect(Robot r)')
  await expect(override).toHaveText('CleaningBot.activate()')

  // declaring GuardBot rules out CleaningBot, so the object falls back to a GuardBot
  await pick('Declared type of the variable', 'GuardBot')
  await expect(readoutValue(page, 'actual class of the object')).toHaveText('GuardBot')
  await expect(overload).toHaveText('inspect(GuardBot r)')
  await expect(fig.getByRole('group', { name: 'Actual class of the object' }).getByRole('button', { name: 'CleaningBot', exact: true })).toBeDisabled()

  await pick('Actual class of the object', 'NightGuardBot')
  await expect(override).toHaveText('GuardBot.activate()')
})
