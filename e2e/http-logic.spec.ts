import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { IDEMPOTENT, SAFE, handle, initialClient, initialServer, phases, requestText, roundTrips, statusClass } from '../app/components/httpData'

// Logic checks for the HTTP figure, then the figure.

test.describe('http and apis', () => {
  test('a new connection costs four round trips, a reused one costs one', () => {
    expect(phases(initialClient()).map((p) => p.id)).toEqual(['dns', 'tcp', 'tls', 'http'])
    expect(roundTrips(initialClient())).toBe(4)
    expect(roundTrips({ dnsCached: true, connectionOpen: false })).toBe(3)
    expect(roundTrips({ dnsCached: true, connectionOpen: true })).toBe(1)
    expect(4 * 50).toBe(200)
  })

  test('the notes API answers each method and target', () => {
    const s0 = initialServer()
    expect(handle(s0, 'GET', '/notes').response.status).toBe(200)
    expect(handle(s0, 'GET', '/notes/1').response.body).toEqual({ id: 1, text: 'Buy milk' })
    expect(handle(s0, 'GET', '/notes/7').response.status).toBe(404)
    const moved = handle(s0, 'GET', '/old-notes').response
    expect([moved.status, moved.headers.Location]).toEqual([301, '/notes'])
    const del = handle(s0, 'DELETE', '/notes').response
    expect([del.status, del.headers.Allow]).toEqual([405, 'GET, POST'])
    expect(handle(s0, 'GET', '/notes', { fault: true }).response.status).toBe(500)

    const post = handle(s0, 'POST', '/notes')
    expect([post.response.status, post.response.headers.Location]).toEqual([201, '/notes/3'])
    expect(handle(post.server, 'GET', '/notes/3').response.status).toBe(200)
    expect(s0.nextId).toBe(3) // the input state is never changed
  })

  test('DELETE is idempotent in effect but not in response; POST is neither', () => {
    const s0 = initialServer()
    const once = handle(s0, 'DELETE', '/notes/2')
    const twice = handle(once.server, 'DELETE', '/notes/2')
    expect([once.response.status, twice.response.status]).toEqual([204, 404])
    expect(twice.server.notes).toEqual(once.server.notes)

    const put1 = handle(s0, 'PUT', '/notes/1')
    expect(handle(put1.server, 'PUT', '/notes/1').server.notes).toEqual(put1.server.notes)

    const post1 = handle(s0, 'POST', '/notes')
    const post2 = handle(post1.server, 'POST', '/notes')
    expect(Object.keys(post2.server.notes)).toHaveLength(4)

    expect(SAFE).toEqual({ GET: true, POST: false, PUT: false, DELETE: false })
    expect(IDEMPOTENT).toEqual({ GET: true, POST: false, PUT: true, DELETE: true })
    expect(statusClass(404)).toBe('4xx')
    expect(requestText('POST', '/notes')).toContain('{"text":"Water the plants"}')
  })
})

test.describe('the figure', () => {
  test('steps a first request, reuses the connection, and runs the notes API', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/http-and-apis/')
    await expect(readoutValue(page, 'round trips, this request')).toHaveText('0 of 4')
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'status')).toHaveText('200 (2xx)')
    await expect(readoutValue(page, 'round trips in total')).toHaveText('4')
    await step.click()
    await expect(readoutValue(page, 'round trips, this request')).toHaveText('1 of 1')
    await expect(readoutValue(page, 'round trips in total')).toHaveText('5')

    const finish = fig.getByRole('button', { name: 'Finish request' })
    await fig.getByRole('button', { name: 'POST', exact: true }).click()
    await finish.click()
    await expect(fig.getByTestId('response')).toContainText('201 Created')
    await expect(fig.getByTestId('response')).toContainText('Location: /notes/3')
    await expect(readoutValue(page, 'notes on the server')).toHaveText('1, 2, 3')

    await fig.getByRole('button', { name: 'DELETE', exact: true }).click()
    await fig.getByRole('button', { name: '/notes/2', exact: true }).click()
    await finish.click()
    await expect(fig.getByTestId('response')).toContainText('204 No Content')
    await finish.click()
    await expect(fig.getByTestId('response')).toContainText('404 Not Found')
    await expect(readoutValue(page, 'notes on the server')).toHaveText('1, 3')

    await fig.getByRole('button', { name: 'Close connection' }).click()
    await expect(readoutValue(page, 'round trips, this request')).toHaveText('0 of 3')
    await fig.getByRole('button', { name: 'server fault' }).click()
    await finish.click()
    await expect(readoutValue(page, 'status')).toHaveText('500 (5xx)')
  })

  test('links both ways with DNS and TCP and UDP', async ({ page }) => {
    await page.goto('/topics/http-and-apis/')
    for (const href of ['/topics/dns/', '/topics/tcp-and-udp/', '/topics/encryption-and-public-keys/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/dns/', '/topics/tcp-and-udp/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/http-and-apis/"]')).toHaveCount(1)
    }
  })
})
