import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// The assessment popup end to end: where the button appears, the question flow,
// keyboard use, Escape and focus return, results, retake, review and report links,
// the phone layout, and blocked storage.

type Q = { id: string; answer: number; options: string[]; section: string; prompt: string }
const questions = (slug: string): Q[] =>
  JSON.parse(readFileSync(join(process.cwd(), 'content', 'assessments', `${slug}.json`), 'utf8')).questions

// every topic the registry lists (so each chapter rollout is checked automatically)
const LIVE = [
  ...readFileSync(join(process.cwd(), 'app', 'components', 'assessment', 'registry.js'), 'utf8').matchAll(
    /^\s*'?([a-z0-9-]+)'?\s*:\s*\(\)\s*=>\s*import\(/gm,
  ),
].map((m) => m[1])

// every topic slug (last field of each topicList row), and those without an assessment
const ALL = [
  ...readFileSync(join(process.cwd(), 'app', 'topicList.js'), 'utf8').matchAll(
    /^[^|\n]+\|\d+\|[^|\n]*\|[^|\n]*\|([a-z0-9-]+)\r?$/gm,
  ),
].map((m) => m[1])
const OTHERS = ALL.filter((slug) => !LIVE.includes(slug))
const OTHERS_WITH_CHECK = OTHERS.filter((slug) =>
  /^Check:/m.test(readFileSync(join(process.cwd(), 'app', 'topics', slug, 'page.mdx'), 'utf8')),
)

async function open(page: Page, slug: string) {
  await page.goto(`/topics/${slug}/`)
  const button = page.getByTestId('assessment-button')
  await expect(async () => {
    await button.click()
    await expect(page.getByTestId('assessment-dialog')).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
}

// choose the option whose text is the authored option `index` of question `q`
async function choose(page: Page, q: Q, index: number) {
  const text = q.options[index].replace(/`/g, '')
  await page.getByTestId('assessment-dialog').locator('label').filter({ hasText: text }).click()
}

async function answerAll(page: Page, qs: Q[], pick: (q: Q) => number) {
  for (let i = 0; i < qs.length; i += 1) {
    await expect(page.getByTestId('assessment-progress')).toHaveText(`Question ${i + 1} of ${qs.length}`)
    await choose(page, qs[i], pick(qs[i]))
    await page.getByRole('button', { name: 'Check answer' }).click()
    await page.getByRole('button', { name: i === qs.length - 1 ? 'See results' : 'Next question' }).click()
  }
}

test.describe('assessment button placement', () => {
  test('every registered topic has the button and no static check; others keep theirs', async ({ page }) => {
    // one page load per registered topic: the list grows with the rollout, so the
    // default 30 seconds is not enough once the whole suite runs alongside
    test.setTimeout(120_000)
    expect(LIVE.length).toBeGreaterThanOrEqual(5)
    for (const slug of LIVE) {
      await page.goto(`/topics/${slug}/`)
      await expect(page.getByTestId('assessment-button')).toBeVisible()
      await expect(page.locator('article')).not.toContainText('Check:')
    }
    // a topic without an assessment shows no button; any that still has a static
    // check keeps it (D4). Both lists come from the repo, so rollouts need no edit here.
    // Once every topic has an assessment (true since item 57), OTHERS is empty and
    // the full list above is the whole check.
    expect(LIVE.length + OTHERS.length).toBe(ALL.length)
    if (OTHERS.length > 0) {
      await page.goto(`/topics/${OTHERS[0]}/`)
      await expect(page.locator('nav[aria-label="Topic navigation"]')).toBeVisible()
      await expect(page.getByTestId('assessment-button')).toHaveCount(0)
    }
    for (const slug of OTHERS_WITH_CHECK.slice(0, 3)) {
      await page.goto(`/topics/${slug}/`)
      await expect(page.getByTestId('assessment-button')).toHaveCount(0)
      await expect(page.locator('article')).toContainText('Check:')
    }
  })
})

test.describe('assessment flow', () => {
  test('a full attempt: check, feedback, results, best score, retake reshuffles', async ({ page }) => {
    const qs = questions('hash-tables')
    await open(page, 'hash-tables')
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeDisabled()

    // first question wrong, to see the feedback for a miss
    await choose(page, qs[0], (qs[0].answer + 1) % 4)
    await page.getByRole('button', { name: 'Check answer' }).click()
    await expect(page.getByTestId('assessment-feedback')).toContainText('Not quite.')
    await expect(page.getByTestId('assessment-dialog')).toContainText('Correct answer')
    await expect(page.getByTestId('assessment-live')).toContainText('Not quite. The correct answer is')
    await page.getByRole('button', { name: 'Next question' }).click()
    const firstOrder = await page.getByTestId('assessment-dialog').locator('label').allInnerTexts()

    // the rest right
    for (let i = 1; i < 5; i += 1) {
      await choose(page, qs[i], qs[i].answer)
      await page.getByRole('button', { name: 'Check answer' }).click()
      await expect(page.getByTestId('assessment-feedback')).toContainText('Correct.')
      await page.getByRole('button', { name: i === 4 ? 'See results' : 'Next question' }).click()
    }
    await expect(page.getByTestId('assessment-score')).toHaveText('You scored 4 of 5. Your best on this topic.')

    // retake: same first question, options reshuffled for question 2 (re-rolled if repeated)
    await page.getByRole('button', { name: 'Retake' }).click()
    await expect(page.getByTestId('assessment-progress')).toHaveText('Question 1 of 5')
    await expect(page.getByTestId('assessment-dialog').locator('legend')).toContainText(qs[0].prompt.replace(/`/g, '').slice(0, 30))
    await choose(page, qs[0], qs[0].answer)
    await page.getByRole('button', { name: 'Check answer' }).click()
    await page.getByRole('button', { name: 'Next question' }).click()
    const secondOrder = await page.getByTestId('assessment-dialog').locator('label').allInnerTexts()
    expect(secondOrder).not.toEqual(firstOrder)

    // close, and the footer shows the best
    await page.getByRole('button', { name: 'Close assessment' }).click()
    await expect(page.getByTestId('assessment-button')).toContainText('Best 4 of 5')
  })

  test('keyboard only: arrows choose, Enter checks, Escape closes and focus returns', async ({ page }) => {
    await open(page, 'joins')
    await expect(page.getByTestId('assessment-dialog').locator('legend')).toBeFocused()
    await page.keyboard.press('Tab') // into the radio group
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeEnabled()
    await page.keyboard.press('Enter') // submits the form: Check answer
    await expect(page.getByTestId('assessment-feedback')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Next question' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('assessment-dialog')).toHaveCount(0)
    await expect(page.getByTestId('assessment-button')).toBeFocused()
  })

  test('the review link closes the popup and lands on its section', async ({ page }) => {
    const qs = questions('cap-theorem')
    await open(page, 'cap-theorem')
    await answerAll(page, qs, (q) => q.answer)
    await expect(page.getByTestId('assessment-score')).toContainText('You scored 5 of 5.')
    const link = page.getByRole('link', { name: `Review: ${qs[2].section}` })
    const href = await link.getAttribute('href')
    await link.click()
    await expect(page.getByTestId('assessment-dialog')).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`${href}$`))
    await expect(page.locator(href!)).toBeInViewport()
  })

  test('the report link is a mailto carrying the topic and question id', async ({ page }) => {
    const qs = questions('gradient-descent')
    await open(page, 'gradient-descent')
    const href = await page.getByRole('link', { name: 'Report a problem with this question' }).getAttribute('href')
    expect(href).toMatch(/^mailto:/)
    expect(decodeURIComponent(href!)).toContain(`question ${qs[0].id}`)
  })
})

test.describe('leaving the assessment and coming back', () => {
  const button = (page: Page) => page.getByTestId('assessment-button')
  const dialog = (page: Page) => page.getByTestId('assessment-dialog')
  const close = (page: Page) => page.getByRole('button', { name: 'Close assessment' }).click()

  // question 1 answered, question 2 chosen but not checked
  async function reachQuestionTwo(page: Page, qs: Q[]) {
    await choose(page, qs[0], qs[0].answer)
    await page.getByRole('button', { name: 'Check answer' }).click()
    await page.getByRole('button', { name: 'Next question' }).click()
    await choose(page, qs[1], 2)
  }

  test('it carries on from the same question, option order and choice, even after a reload', async ({ page }) => {
    const qs = questions('relational-model')
    await open(page, 'relational-model')
    await reachQuestionTwo(page, qs)
    const order = await dialog(page).locator('label').allInnerTexts()
    await close(page)
    await expect(button(page)).toContainText('Continue assessment')
    await expect(button(page)).toContainText('Question 2 of 5')

    const expectResumed = async () => {
      await expect(page.getByTestId('assessment-progress')).toHaveText('Question 2 of 5')
      expect(await dialog(page).locator('label').allInnerTexts()).toEqual(order)
      await expect(dialog(page).locator('input:checked')).toHaveValue('2')
    }
    await button(page).click()
    await expectResumed()
    await open(page, 'relational-model') // loads the page again
    await expectResumed()

    // a checked answer comes back checked, and the first answer still counts
    await page.getByRole('button', { name: 'Check answer' }).click()
    await close(page)
    await button(page).click()
    await expect(page.getByTestId('assessment-feedback')).toBeVisible()
    await page.getByRole('button', { name: 'Next question' }).click()
    for (let i = 2; i < 5; i += 1) {
      await choose(page, qs[i], qs[i].answer)
      await page.getByRole('button', { name: 'Check answer' }).click()
      await page.getByRole('button', { name: i === 4 ? 'See results' : 'Next question' }).click()
    }
    const score = 4 + (qs[1].answer === 2 ? 1 : 0)
    await expect(page.getByTestId('assessment-score')).toContainText(`You scored ${score} of 5.`)

    // the results are still there after a look at the page; the button is back to normal
    await close(page)
    await expect(button(page)).toContainText('Take assessment')
    await expect(button(page)).toContainText(`Best ${score} of 5`)
    await button(page).click()
    await expect(page.getByTestId('assessment-score')).toContainText(`You scored ${score} of 5.`)
  })

  test('Start over begins again, and an untouched attempt is not offered to continue', async ({ page }) => {
    await open(page, 'relational-model')
    const startOver = page.getByRole('button', { name: 'Start over' })
    await expect(startOver).toHaveCount(0)
    await reachQuestionTwo(page, questions('relational-model'))
    await startOver.click()
    await expect(page.getByTestId('assessment-progress')).toHaveText('Question 1 of 5')
    await expect(dialog(page).locator('input:checked')).toHaveCount(0)
    await close(page)
    await expect(button(page)).toContainText('Take assessment')
  })

  test('moving to the next topic opens that topic\'s own questions', async ({ page }) => {
    await open(page, 'relational-model')
    await reachQuestionTwo(page, questions('relational-model'))
    await close(page)
    await page.locator('nav[aria-label="Topic navigation"] a[href="/topics/select-where-case/"]').click()
    await expect(page).toHaveURL(/select-where-case/)
    await expect(button(page)).toContainText('Take assessment')
    await button(page).click()
    await expect(dialog(page).locator('legend')).toHaveText(questions('select-where-case')[0].prompt.replace(/`/g, ''))
    await close(page)
    await page.goBack()
    await expect(button(page)).toContainText('Question 2 of 5')
  })

  test('code inside an option sits in the line of text', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const qs = questions('relational-model')
    await open(page, 'relational-model')
    await reachQuestionTwo(page, qs)
    const code = dialog(page).locator('label code').first()
    expect(await code.evaluate((el) => getComputedStyle(el).display)).toBe('inline')
    expect((await code.boundingBox())!.width).toBeLessThan(150)
  })
})

test.describe('assessment on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 } })

  test('the button sits on its own row above Previous and Next, and the popup is full-screen', async ({ page }) => {
    await page.goto('/topics/encapsulation/')
    const button = await page.getByTestId('assessment-button').boundingBox()
    const prev = await page.locator('nav[aria-label="Topic navigation"] a').first().boundingBox()
    expect(button!.y + button!.height).toBeLessThanOrEqual(prev!.y)
    await open(page, 'encapsulation')
    const box = await page.getByTestId('assessment-dialog').boundingBox()
    expect(Math.round(box!.width)).toBe(390)
    expect(Math.round(box!.x)).toBe(0)
  })
})

test.describe('assessment without storage', () => {
  test('works when localStorage throws', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('storage blocked')
        },
      })
    })
    const qs = questions('encapsulation')
    await open(page, 'encapsulation')
    await answerAll(page, qs, (q) => q.answer)
    await expect(page.getByTestId('assessment-score')).toContainText('You scored 5 of 5.')
  })
})
