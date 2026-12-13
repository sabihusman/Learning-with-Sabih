import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { CLASSES, LEAF, ancestry, lookupPath, resolveMembers } from '../app/components/inheritanceData'
import { withdrawAllowed } from '../app/components/encapsulationData'

// Checks for the facts the Inheritance and Encapsulation pages state about their
// figures (item 57, part 2).

const stopsAt = (method: string) => {
  const path = lookupPath(LEAF, method)
  return { cls: path[path.length - 1].cls, checked: path.length }
}

test('lookup starts at the actual class and takes the first match on the way up', () => {
  expect(ancestry(LEAF)).toEqual(['AttackGuardBot', 'GuardBot', 'Robot'])
  expect(stopsAt('attack')).toEqual({ cls: 'AttackGuardBot', checked: 1 })
  expect(stopsAt('patrol')).toEqual({ cls: 'GuardBot', checked: 2 })
  // overridden in GuardBot, so Robot's version is never reached
  expect(stopsAt('reportStatus')).toEqual({ cls: 'GuardBot', checked: 2 })
  expect(stopsAt('move')).toEqual({ cls: 'Robot', checked: 3 })
  // every step before the last is a miss
  for (const m of ['attack', 'patrol', 'reportStatus', 'move']) {
    const path = lookupPath(LEAF, m)
    expect(path.slice(0, -1).every((p) => !p.found)).toBe(true)
    expect(path[path.length - 1].found).toBe(true)
  }
})

test('a subclass sees the parent fields as inherited and its overrides as overridden', () => {
  const guard = resolveMembers('GuardBot')
  expect(guard.fields.map((f) => `${f.name}:${f.tag}`)).toEqual(['name:inherited', 'batteryLevel:inherited'])
  expect(guard.methods.find((m) => m.name === 'reportStatus')!.tag).toBe('overridden')
  expect(guard.methods.find((m) => m.name === 'move')!.tag).toBe('inherited')
  expect(CLASSES.Robot.parent).toBeNull()
})

test('the withdraw guard refuses a negative amount, zero, and an overdraw', () => {
  expect([40, 100].map((a) => withdrawAllowed(100, a))).toEqual([true, true])
  expect([-100, 0, 101].map((a) => withdrawAllowed(100, a))).toEqual([false, false, false])
})

test('inheritance figure: reportStatus() resolves in GuardBot, move() in Robot', async ({ page }) => {
  const { fig } = await openFigure(page, '/topics/inheritance/')
  await expect(readoutValue(page, 'resolved in')).toHaveText('not called yet')
  await fig.getByRole('button', { name: 'reportStatus()', exact: true }).click()
  await expect(readoutValue(page, 'resolved in')).toHaveText('GuardBot', { timeout: 15000 })
  await fig.getByRole('button', { name: 'move()', exact: true }).click()
  await expect(readoutValue(page, 'resolved in')).toHaveText('Robot', { timeout: 15000 })
})
