import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import { LAST_STEP, STATES, heapObjectCount, referenceCount } from '../app/components/constructorsHeapData'

// Checks for the two OOP figures touched by item 57, part 1: the static field added
// to the classes figure, and the reference trace.

test('reference trace: two references and one object at the end, with the name changed', () => {
  const end = STATES[LAST_STEP]
  expect([referenceCount(end), heapObjectCount(end), end.heap!.name]).toEqual([2, 1, 'Max'])
  // the variable exists with no value before any object does, and the object's
  // field is still unset when it is first allocated
  expect([referenceCount(STATES[1]), heapObjectCount(STATES[1])]).toEqual([0, 0])
  expect(STATES[2].heap!.name).toBeNull()
  expect(STATES[1].status).toContain('has no value yet')
})

test('classes figure: each robot has its own battery; robotCount is one value for the class', async ({ page }) => {
  const { fig } = await openFigure(page, '/topics/classes-and-objects/')
  const count = fig.getByTestId('static-field')
  await expect(count).toContainText('robotCount = 0')
  await clickTimes(fig.getByRole('button', { name: 'new Robot(...)' }), 3)
  await expect(count).toContainText('robotCount = 3')
  await expect(readoutValue(page, 'Robot.robotCount (static)')).toHaveText('3')
  await expect(fig.getByTestId('static-field')).toHaveCount(1)

  // lower the first robot's battery directly: the other two keep theirs
  await fig.getByTitle('External direct field write: r.batteryLevel -= 15').first().click()
  await expect(fig.getByText('85%')).toHaveCount(1)
  // two robots still at 100%, plus the blueprint's default and its readout
  await expect(fig.getByText('100%', { exact: true })).toHaveCount(4)
  await expect(count).toContainText('robotCount = 3')
})
