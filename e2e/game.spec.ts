import { expect, test, type Page } from '@playwright/test'

const SAVE = 'chop-stack.save.v1'

function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text())
  })
  return errors
}

async function open(page: Page, save?: object): Promise<void> {
  if (save) await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [SAVE, JSON.stringify(save)] as const)
  await page.goto('/?test')
  await expect(page.getByTestId('title')).toBeVisible({ timeout: 60_000 })
}

const state = (page: Page) => page.evaluate(() => (window as unknown as { cut: { state: () => Record<string, unknown> } }).cut.state())

test('first minute: Play opens order 1 with its scoreboard and the tap hint; a tap flips the knife; the finished order pays and opens order 2', async ({ page }) => {
  const errors = watchErrors(page)
  await open(page)
  await page.getByTestId('play').click()
  await expect(page.getByTestId('scoreboard')).toBeVisible()
  await expect(page.getByTestId('hint')).toContainText('Tap to flip')
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page))?.flips).toBe(1)
  // Replay the proven three-star taps.
  await page.evaluate(() => (window as unknown as { cut: { autoplay: (n: number) => void } }).cut.autoplay(1))
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 40_000 })
  await expect(page.locator('.star.on')).toHaveCount(3)
  await expect(page.getByTestId('tally')).toContainText('×')
  await expect(page.getByTestId('reward')).toContainText('+')
  await page.getByTestId('next').click()
  await expect(page.getByTestId('scoreboard')).toContainText('Order 2')
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE)
  expect(saved.open).toBe(2)
  expect(saved.coins).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('pause: the button opens the sheet without flipping the knife; Resume and P work; Title screen goes home', async ({ page }) => {
  await open(page)
  await page.getByTestId('play').click()
  await page.getByTestId('pause').click()
  await expect(page.getByTestId('pause-sheet')).toBeVisible()
  expect((await state(page))?.flips).toBe(0)
  await page.getByTestId('resume').click()
  await expect(page.getByTestId('pause-sheet')).toHaveCount(0)
  await page.keyboard.press('p')
  await expect(page.getByTestId('pause-sheet')).toBeVisible()
  await page.locator('[data-action="home"]').click()
  await expect(page.getByTestId('title')).toBeVisible()
})

test('settings: language and sound switches are saved', async ({ page }) => {
  await open(page)
  await page.getByTestId('open-settings').click()
  await page.locator('[data-set="lang"][data-value="cs"]').click()
  await expect(page.getByTestId('settings')).toContainText('Nastavení')
  await page.locator('[data-set="sound"][data-value="off"]').click()
  await page.locator('[data-action="close"]').click()
  await expect(page.getByTestId('play')).toContainText('Hrát')
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE)
  expect(saved.settings).toMatchObject({ lang: 'cs', sound: false })
})

test('kitchens and knives: an open order starts from the map; a knife is bought with coins and put to use', async ({ page }) => {
  await open(page, { version: 1, coins: 400, stars: { o1: 3, o2: 2 }, open: 3, knives: ['chef'], knife: 'chef', settings: { sound: false, music: false, shake: true, lang: 'en' } })
  await expect(page.getByTestId('play')).toContainText('Order 3')
  await page.getByTestId('kitchens').click()
  await expect(page.getByTestId('kitchens-screen')).toBeVisible()
  await expect(page.locator('.node.locked').first()).toBeDisabled()
  await page.locator('[data-action="open"][data-n="2"]').click()
  await expect(page.getByTestId('scoreboard')).toContainText('Order 2')
  await page.getByTestId('pause').click()
  await page.locator('[data-action="home"]').click()
  await page.getByTestId('knives').click()
  await page.locator('[data-action="buy"][data-knife="santoku"]').click()
  await expect(page.getByTestId('knife-santoku')).toContainText('In use')
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE)
  expect(saved).toMatchObject({ coins: 250, knife: 'santoku', knives: ['chef', 'santoku'] })
})

test('a phone held upright: tapping the counter flips the knife and the scoreboard stays on screen', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await open(page)
  await page.getByTestId('play').tap()
  await page.tap('#stage', { position: { x: 200, y: 700 } })
  await expect.poll(async () => (await state(page))?.flips).toBe(1)
  const box = await page.getByTestId('scoreboard').boundingBox()
  expect(box!.width).toBeGreaterThan(150)
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
  await context.close()
})

test('daily special: the title offers it with its coins; serving it pays once, starts the streak and marks it done', async ({ page }) => {
  const errors = watchErrors(page)
  await open(page)
  await expect(page.getByTestId('daily')).toContainText('Daily special')
  await expect(page.getByTestId('daily')).toContainText('+40')
  await page.evaluate(() => (window as unknown as { cut: { autoplayDaily: () => void } }).cut.autoplayDaily())
  await expect(page.getByTestId('scoreboard')).toContainText('Daily special')
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('reward')).toContainText('+40')
  await expect(page.getByTestId('result')).toContainText('Streak: 1')
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE)
  expect(saved.daily.streak).toBe(1)
  expect(saved.open).toBe(1)
  await page.locator('[data-action="home"]').click()
  await expect(page.locator('[data-testid="daily"].done')).toBeVisible()
  await expect(page.getByTestId('daily')).toContainText('1')
  expect(errors).toEqual([])
})
