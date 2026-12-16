import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { SCRIPT, bucketOf, equal, hashOf, run, size, valueHash } from '../app/components/equalityData'

// Logic checks for the equals and hashCode figure, then the figure.

const results = (version: string) =>
  run(version)
    .slice(1)
    .filter((s) => s.last!.result !== undefined)
    .map((s) => s.last!.result)

test.describe('equals and hashCode', () => {
  test('the page numbers: Objects.hash(1, 2) is 994 in bucket 2, Objects.hash(5, 2) is 1118 in bucket 14', () => {
    expect(valueHash(1, 2)).toBe(994)
    expect(valueHash(5, 2)).toBe(1118)
    expect(bucketOf(994)).toBe(2)
    expect(bucketOf(1118)).toBe(14)
    expect(SCRIPT).toHaveLength(7)
  })

  test('no overrides: two elements, the probe is not found, a is still found after the change', () => {
    expect(results('none')).toEqual([true, true, false, true])
    expect(size(run('none')[7])).toBe(2)
  })

  test('equals only: a.equals(b) is true yet the set holds both', () => {
    const end = run('equals')[7]
    expect(equal('equals', { name: 'a', x: 1, y: 2 }, { name: 'b', x: 1, y: 2 })).toBe(true)
    expect(results('equals')).toEqual([true, true, false, true])
    expect(size(end)).toBe(2)
    expect(bucketOf(hashOf('equals', end.objects.a))).not.toBe(bucketOf(hashOf('equals', end.objects.b)))
  })

  test('both: the duplicate is refused, the probe is found, and changing a loses it', () => {
    expect(results('both')).toEqual([true, false, true, false])
    const end = run('both')[7]
    expect(size(end)).toBe(1)
    expect(end.buckets[2]).toEqual(['a'])
    expect(end.last!.bucket).toBe(14)
  })
})

test.describe('the figure', () => {
  test('runs the three versions of Point', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/equals-and-hashcode/')
    await expect(readoutValue(page, 'set.size()')).toHaveText('0')
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'set.size()')).toHaveText('2')
    await expect(readoutValue(page, 'a.equals(b)')).toHaveText('false')

    await fig.getByRole('button', { name: 'equals only' }).click()
    await expect(readoutValue(page, 'a.equals(b)')).toHaveText('true')
    await expect(readoutValue(page, 'set.size()')).toHaveText('2')
    await expect(readoutValue(page, 'same hashCode')).toHaveText('false')

    await fig.getByRole('button', { name: 'equals and hashCode' }).click()
    await expect(readoutValue(page, 'set.size()')).toHaveText('1')
    await expect(readoutValue(page, 'same hashCode')).toHaveText('true')
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'last result')).toHaveText('false')
    await expect(fig.locator('[data-lost="true"]')).toHaveCount(1)
    await expect(step).toBeDisabled()
  })

  test('links both ways with Polymorphism and Hash Tables', async ({ page }) => {
    await page.goto('/topics/equals-and-hashcode/')
    for (const href of ['/topics/polymorphism/', '/topics/hash-tables/', '/topics/constructors-and-the-heap/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/polymorphism/', '/topics/hash-tables/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/equals-and-hashcode/"]')).toHaveCount(1)
    }
  })
})
