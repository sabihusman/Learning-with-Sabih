import { test, expect } from '@playwright/test'

// The 3D figures wait for their label font, so it has to come from our own site (#418).
// If the font lacked a character, the text library would ask the outside server for another
// one, so "no outside request" also means every character in the labels is covered.

for (const slug of ['embeddings', 'attention']) {
  test(`${slug}: the 3D figure appears with every outside server blocked`, async ({ page, baseURL }) => {
    test.setTimeout(60_000)
    const home = new URL(baseURL ?? '').origin
    const outside: string[] = []
    const fonts: number[] = []
    await page.route(
      (url) => url.protocol.startsWith('http') && url.origin !== home,
      (route) => {
        outside.push(route.request().url())
        return route.abort()
      },
    )
    page.on('response', (r) => {
      if (/\.ttf$/.test(new URL(r.url()).pathname)) fonts.push(r.status())
    })

    await page.goto(`/topics/${slug}/`)
    const scene = page.locator('figure [role="img"]').filter({ has: page.locator('canvas') })
    // the labels ask for their font after the scene first appears, and hide it until they have one
    await expect.poll(() => fonts.length, { timeout: 30_000 }).toBeGreaterThan(0)
    await expect(scene).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('Loading 3D scene')).toBeHidden()
    expect(fonts.every((status) => status === 200)).toBe(true)
    expect(outside).toEqual([])
  })
}
