import { test, expect } from '@playwright/test'
import { replay, withdrawAllowed, invariantBroken } from '../app/components/encapsulationData'

// The guard enforces both of the page's rules: the balance never goes negative,
// and a withdrawal never adds money (decision D10).

test('the guard refuses overdraws and non-positive amounts', () => {
  expect(withdrawAllowed(60, 40)).toBe(true)
  expect(withdrawAllowed(60, 60)).toBe(true)
  expect(withdrawAllowed(60, 200)).toBe(false) // overdraw
  expect(withdrawAllowed(60, -100)).toBe(false) // would add money
  expect(withdrawAllowed(60, 0)).toBe(false)
})

test('the figure\'s three actions end at -$700 public and $60 private', () => {
  const end = (mode: 'public' | 'private') => replay(mode, 3)
  expect(end('public').balance).toBe(-700)
  expect(invariantBroken(end('public').balance)).toBe(true)
  expect(end('private').balance).toBe(60)
  expect(end('private').outcomes).toEqual(['applied', 'nocompile', 'refused'])
})
