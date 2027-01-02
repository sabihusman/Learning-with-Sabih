import { test, expect, type Page } from '@playwright/test'
import { WORDS as SENTENCE, attentionRow } from '../app/components/attentionData'
import { WORDS as CLOUD, nearestNeighbors } from '../app/components/embeddingsData'
import { dotToBox, fitCamera, isTall, labelPx, placeLabels, projectPoint, turnPoint } from '../app/components/sceneLabels'
import { readoutValue } from './util'

// Words inside the 3D figures are pixels, so the page tests cannot see them leave the figure or
// land on each other (#422). The figure writes where it drew each word, in canvas pixels, to
// data-labels once the view has come to rest. The checks here do their own sums on those boxes.

type Box = { x: number; y: number; w: number; h: number }
type Size = { width: number; height: number }

function faults(boxes: Record<string, Box>, size: Size): string[] {
  const found: string[] = []
  const all = Object.entries(boxes)
  all.forEach(([id, a], i) => {
    if (a.x < 0 || a.y < 0 || a.x + a.w > size.width || a.y + a.h > size.height) found.push(`${id} leaves the figure`)
    if (a.h < 12.9) found.push(`${id} is ${a.h.toFixed(1)}px`)
    for (const [other, b] of all.slice(i + 1)) {
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) found.push(`${id} is on ${other}`)
    }
  })
  return found
}

async function drawn(page: Page, count: number): Promise<{ boxes: Record<string, Box>; size: Size }> {
  const canvas = page.locator('figure canvas[data-labels]')
  await canvas.scrollIntoViewIfNeeded({ timeout: 30_000 })
  const boxes = JSON.parse((await canvas.getAttribute('data-labels')) ?? '{}') as Record<string, Box>
  expect(Object.keys(boxes)).toHaveLength(count)
  const size = await canvas.evaluate((el) => ({ width: (el as HTMLElement).offsetWidth, height: (el as HTMLElement).offsetHeight }))
  return { boxes, size }
}

for (const width of [320, 375, 768, 1280]) {
  test(`both 3D figures at ${width}px: every word is inside, and none is on another`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 800 })

    await page.goto('/topics/embeddings/')
    const cloud = await drawn(page, CLOUD.length)
    expect(faults(cloud.boxes, cloud.size)).toEqual([])

    await page.goto('/topics/attention/')
    const before = await drawn(page, SENTENCE.length)
    expect(faults(before.boxes, before.size)).toEqual([])
    // picking another word changes the dots and the lines, so the words are placed again
    const canvas = page.locator('figure canvas[data-labels]')
    const was = await canvas.getAttribute('data-labels')
    await page.getByTestId('query-4').click()
    await expect(readoutValue(page, 'selected')).toHaveText('the')
    await expect.poll(() => canvas.getAttribute('data-labels')).not.toBe(was)
    const after = await drawn(page, SENTENCE.length)
    expect(faults(after.boxes, after.size)).toEqual([])
  })
}

// The same layout without a browser, for every word a reader can pick and every width in between.
// A word's width is estimated here; the tests above use the drawn one.
const FOV = 45
const figures = {
  attention: {
    words: SENTENCE, camera: [0, 2.2, 15], tallCamera: [0, 2.2, 15], max: 30, fontSize: 0.46, biggest: 0.32,
    first: (id: number | string, tall: boolean) => (tall ? ['right', 'left'] : Number(id) % 2 === 0 ? ['above', 'below'] : ['below', 'above']),
    look: (picked: number | string | null) => {
      const weights = attentionRow(picked as number).weights as number[]
      const most = Math.max(...weights)
      return {
        radius: (id: number | string) => (id === picked ? 0.32 : 0.14 + (weights[id as number] / most) * 0.16),
        links: SENTENCE.filter((w) => w.id !== picked && weights[w.id] / most >= 0.05).map((w) => ({ id: w.id, width: 1 + (weights[w.id] / most) * 5 })),
      }
    },
    picks: SENTENCE.map((w) => w.id) as (number | string | null)[],
  },
  embeddings: {
    words: CLOUD, camera: [7, 4.5, 12], tallCamera: [-5, 4.5, 13], max: 28, fontSize: 0.42, biggest: 0.3,
    first: () => ['above', 'right', 'left', 'below'],
    look: (picked: number | string | null) => {
      const near = picked == null ? [] : (nearestNeighbors(picked as string, 3) as { id: string }[]).map((n) => n.id)
      return {
        radius: (id: number | string) => (id === picked ? 0.3 : near.includes(id as string) ? 0.22 : 0.16),
        links: near.map((id) => ({ id, width: 2 })),
      }
    },
    picks: [null, ...CLOUD.map((w) => w.id)] as (number | string | null)[],
  },
}

for (const [name, figure] of Object.entries(figures)) {
  test(`${name}: words fit and stay apart for every pick and every width`, () => {
    const problems: string[] = []
    let checked = 0
    for (let width = 206; width <= 760; width += 6) {
      const size = { width, height: 440 }
      const tall = isTall(size)
      const words = (figure.words as { id: number | string; label: string; pos: number[] }[]).map((w) => ({ ...w, pos: turnPoint(w.pos, tall) as number[] }))
      const eye = fitCamera({ items: words, camera: tall ? figure.tallCamera : figure.camera, max: figure.max, size, fov: FOV, fontSize: figure.fontSize, radius: figure.biggest })
      const at = (id: number | string) => projectPoint(words.find((w) => w.id === id)!.pos, eye, size, FOV)
      for (const picked of figure.picks) {
        const { radius, links } = figure.look(picked)
        const items = words.map((w) => {
          const p = at(w.id)
          const h = labelPx(figure.fontSize, p.scale)
          return { id: w.id, x: p.x, y: p.y, r: radius(w.id) * p.scale, w: w.label.length * h * 0.56, h, first: figure.first(w.id, tall) }
        })
        const lines = links.map(({ id, width: thick }) => ({ ends: [at(picked!).x, at(picked!).y, at(id).x, at(id).y], width: thick }))
        const boxes = placeLabels({ items, lines, size }) as Record<string, Box>
        checked += 1
        for (const f of faults(boxes, size)) problems.push(`${width}px, ${picked} picked: ${f}`)
        for (const item of items) {
          const box = boxes[item.id]
          for (const other of items) {
            if (other === item) continue
            // A word's box is a full line high, so its corners are empty: 2px there touches no letter.
            if (dotToBox(other, box) < -2) problems.push(`${width}px, ${picked} picked: ${item.id} is on the dot of ${other.id}`)
            // On a wide figure some dots touch each other, so a word can be a few pixels nearer the next one.
            const nearer = dotToBox(item, box) - dotToBox(other, box)
            if (nearer > (tall ? 3 : 8)) problems.push(`${width}px, ${picked} picked: ${item.id} is ${nearer.toFixed(0)}px nearer the dot of ${other.id}`)
          }
        }
      }
    }
    expect(checked).toBe(93 * figure.picks.length)
    expect(problems).toEqual([])
  })
}

test('on a computer-width figure both cameras stay where they were', () => {
  const size = { width: 606, height: 440 }
  for (const f of Object.values(figures)) {
    const items = f.words.map((w) => ({ label: w.label, pos: w.pos }))
    const eye = fitCamera({ items, camera: f.camera, max: f.max, size, fov: FOV, fontSize: f.fontSize, radius: f.biggest })
    eye.forEach((v: number, i: number) => expect(v).toBeCloseTo(f.camera[i], 9))
  }
})
