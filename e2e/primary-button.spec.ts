import { test, expect, type Locator } from '@playwright/test'
import { clickTimes, openFigure } from './util'

// The primary button is dark while it can be used, and looks like any other
// disabled button when it cannot. Figure controls and buttons inside a card
// get their styles from two different files, so each has a test.
const DARK = 'rgb(26, 26, 26)'
const WHITE = 'rgb(255, 255, 255)'

const look = (button: Locator) => button.evaluate((el) => {
  const { backgroundColor, color, borderTopColor } = getComputedStyle(el)
  return [backgroundColor, color, borderTopColor].join(' | ')
})

async function expectDark(button: Locator): Promise<void> {
  await expect(button).toBeEnabled()
  await expect.poll(() => look(button)).toBe([DARK, WHITE, DARK].join(' | '))
}

// Colours fade over 0.1 s, so both buttons are read again until they agree.
async function expectSameDisabledLook(button: Locator, other: Locator): Promise<void> {
  await expect(button).toBeDisabled()
  await expect(other).toBeDisabled()
  await expect(async () => expect(await look(button)).toBe(await look(other))).toPass({ timeout: 5000 })
  await expect(button).toHaveCSS('background-color', WHITE)
}

test('Step under a figure is dark until the run is over, then looks like Play', async ({ page }) => {
  const { fig, step } = await openFigure(page, '/topics/consensus/')
  await expectDark(step)
  await clickTimes(step, 9)
  await expectSameDisabledLook(step, fig.getByRole('button', { name: 'Play', exact: true }))
})

test('Insert inside a card is dark once there is a value, and looks like Search before that', async ({ page }) => {
  const { fig } = await openFigure(page, '/topics/binary-search-trees/')
  const value = fig.getByLabel('Value to insert, search, or delete')
  const insert = fig.getByRole('button', { name: 'Insert', exact: true })
  await value.fill('')
  await expectSameDisabledLook(insert, fig.getByRole('button', { name: 'Search', exact: true }))
  await value.fill('42')
  await expectDark(insert)
})
