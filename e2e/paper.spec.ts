import { test, expect } from '@playwright/test'
import { registerAndEnter, clickButton } from './helpers'

for (const theme of ['light', 'dark']) {
  test(`答题页和答题卡沿用主页配色 · ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('shiti:theme', value), theme)
    await registerAndEnter(page)
    await clickButton(page, '立即开始')
    await page.locator('.choices button').first().click()
    const palette = await page.locator('html').evaluate((root) => {
      const style = getComputedStyle(root)
      const color = (token: string) => {
        const probe = document.createElement('span')
        probe.style.color = style.getPropertyValue(token)
        root.append(probe)
        const value = getComputedStyle(probe).color
        probe.remove()
        return value
      }
      return { green: color('--green'), btn: color('--btn'), light: color('--light') }
    })
    await expect(page.locator('.page-no')).toHaveCSS('color', palette.green)
    await expect(page.getByRole('button', { name: '确认答案' })).toHaveCSS(
      'background-color',
      palette.btn,
    )
    await expect(page.locator('.choices button').first()).toHaveCSS(
      'background-color',
      palette.light,
    )
    await expect(page.locator('.paper-top')).toHaveCSS('border-bottom-width', '0px')
    await page.screenshot({ path: `.local/paper-${theme}.png` })
    await page.getByRole('button', { name: '答题卡', exact: true }).click()
    await expect(page.locator('.answer-grid [aria-current]')).toHaveCSS(
      'outline-color',
      palette.green,
    )
    await page.screenshot({ path: `.local/card-${theme}.png` })
  })
}

test('纸页跳题、背题和断点续做不重复判分', async ({ page }) => {
  await registerAndEnter(page)
  await clickButton(page, '立即开始')
  await clickButton(page, '答题卡')
  await clickButton(page, '第 4 题，未答')
  await expect(page.locator('.paper-pager b')).toHaveText('4 / 4')
  await clickButton(page, '背题')
  await expect(page.locator('.detail')).toContainText('背题模式')
  await clickButton(page, '答题')
  await page.locator('.choices button').nth(2).click()
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '确认答案')
  await expect(page.locator('.detail')).toContainText('答对了')

  await page.locator('.back').click()
  await page.reload()
  await expect(page.getByText(/已答 1\/4/)).toBeVisible()
  await page.getByText('继续上次答题').click()
  await expect(page.locator('.paper-pager b')).toHaveText('1 / 4')
  await page.locator('.choices button').nth(1).click()
  await clickButton(page, '确认答案')
  await expect(page.locator('.detail')).toContainText('答对了')

  await clickButton(page, '答题卡')
  await clickButton(page, '第 4 题，正确')
  await expect(page.locator('.choices button').first()).toBeDisabled()
  await clickButton(page, '下一题')
  await expect(page.locator('.paper-pager b')).toHaveText('2 / 4')
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '确认答案')
  await clickButton(page, '下一题')
  await page.locator('.choices button').nth(2).click()
  await clickButton(page, '确认答案')
  await clickButton(page, '查看结果')
  await expect(page.locator('.result-view')).toContainText('答对 4 题')
})

test('横向滑动切题，垂直滚动保持当前题号', async ({ page }) => {
  await registerAndEnter(page)
  await page.getByText('立即开始').click()
  const swipe = async (x: number, y: number) =>
    page.locator('.exercise h1').evaluate(
      (el, [x, y]) => {
        const touch = (clientX: number, clientY: number) =>
          new Touch({ identifier: 1, target: el, clientX, clientY })
        el.dispatchEvent(
          new TouchEvent('touchstart', { touches: [touch(220, 200)], bubbles: true }),
        )
        el.dispatchEvent(
          new TouchEvent('touchend', { changedTouches: [touch(x, y)], bubbles: true }),
        )
      },
      [x, y],
    )
  await swipe(180, 410)
  await expect(page.locator('.paper-pager b')).toHaveText('1 / 4')
  await swipe(30, 215)
  await expect(page.locator('.paper-pager b')).toHaveText('2 / 4')
  await swipe(325, 205)
  await expect(page.locator('.paper-pager b')).toHaveText('1 / 4')
})
