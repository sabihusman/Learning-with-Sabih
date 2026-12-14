import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { ORDERS, PRESETS, SqlSyntaxError, leakedRows, runLookup, tokenize, unsafeSql } from '../app/components/sqlInjectionData'

// Pure-logic checks for the SQL injection figure, then figure checks.

const ids = (input: string, mode = 'unsafe') => {
  const r = runLookup(input, mode)
  return r.error ? null : r.rows.map((x: { id: number }) => x.id).sort((a: number, b: number) => a - b)
}

test.describe('pasted query, read as a database reads it', () => {
  // Expected rows come from running the same pasted text in SQLite against the same
  // seven rows; null means SQLite reported a syntax error.
  const SQLITE: Array<[string, number[] | null]> = [
    ['ana', [101, 102]],
    ["x' OR '1'='1", [101, 102, 104, 106, 107]],
    ["x' OR 1=1 --", [101, 102, 103, 104, 105, 106, 107]],
    ["o'brien", null],
    ["x') OR ('1'='1", null],
    ["ana' AND '1'='2", []],
    ["' OR paid = 0 --", [103, 105]],
    ["bo' --", [104, 105]],
    ["o''brien", [106]],
    ["x' OR customer = 'bo", [104]],
  ]
  for (const [input, expected] of SQLITE) {
    test(`${JSON.stringify(input)} gives what SQLite gives`, () => {
      expect(ids(input)).toEqual(expected)
    })
  }

  test('AND binds tighter than OR, and -- comments out the rest of the line', () => {
    expect(unsafeSql("x' OR '1'='1")).toBe("SELECT id, customer, item, total FROM orders WHERE customer = 'x' OR '1'='1' AND paid = 1")
    const tokens = tokenize("customer = 'x' OR 1=1 -- AND paid = 1")
    expect(tokens.map((t: { kind: string }) => t.kind)).toEqual(['name', 'symbol', 'string', 'keyword', 'number', 'symbol', 'number', 'comment'])
    expect(tokenize("'it''s'")[0].value).toBe("it's")
    expect(() => tokenize("'open")).toThrow(SqlSyntaxError)
  })

  test('which characters of the input became code', () => {
    const { roles } = runLookup("x' OR 1=1 --", 'unsafe')
    expect(roles!.join(',')).toBe('data,code,space,code,code,space,code,code,code,space,comment,comment')
    expect(runLookup('ana', 'unsafe').roles).toEqual(['data', 'data', 'data'])
  })
})

test.describe('bound to a placeholder', () => {
  test('the query text is fixed and every input is just a name', () => {
    for (const p of PRESETS) {
      const r = runLookup(p.input, 'safe')
      expect(r.sql).toBe('SELECT id, customer, item, total FROM orders WHERE customer = ? AND paid = 1')
      expect(r.error).toBeNull()
      expect(leakedRows(p.input, r.rows)).toEqual([])
    }
    expect([ids('ana', 'safe'), ids("x' OR '1'='1", 'safe'), ids("x' OR 1=1 --", 'safe'), ids("o'brien", 'safe')]).toEqual([[101, 102], [], [], [106]])
    expect(ORDERS).toHaveLength(7)
  })
})

test.describe('sql injection figure', () => {
  test('presets in both modes', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/sql-injection/')
    const press = (name: string) => fig.getByRole('button', { name, exact: true }).click()
    await expect(readoutValue(page, 'rows returned')).toHaveText('2')

    await press("x' OR '1'='1")
    await expect(readoutValue(page, 'rows returned')).toHaveText('5')
    await expect(readoutValue(page, 'rows that should not show')).toHaveText('5')
    await expect(fig.getByTestId('sql-text')).toContainText("customer = 'x' OR '1'='1' AND paid = 1")
    await expect(fig.locator('[data-role="code"]')).toHaveCount(7)

    await press("x' OR 1=1 --")
    await expect(readoutValue(page, 'rows returned')).toHaveText('7')

    await press("o'brien")
    await expect(fig.getByTestId('sql-error')).toContainText('never closed')

    await press('Bound to a placeholder')
    await expect(readoutValue(page, 'rows returned')).toHaveText('1')
    await expect(fig.getByTestId('sql-text')).toHaveText('SELECT id, customer, item, total FROM orders WHERE customer = ? AND paid = 1')
    await press("x' OR 1=1 --")
    await expect(readoutValue(page, 'rows returned')).toHaveText('0')

    await fig.getByRole('textbox').fill('bo')
    await expect(readoutValue(page, 'rows returned')).toHaveText('1')
  })
})
