import { expect, test } from '@playwright/test'

test('答错、收藏、刷新、错题重练和移出错题本', async ({ page }) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name })
  await expect(button('生理学')).toBeVisible()
  await page.screenshot({ path: '.local/home.png', fullPage: true })
  await button('生理学').click()
  await page.screenshot({ path: '.local/practice.png', fullPage: true })
  await expect(button('确认答案')).toBeDisabled()
  await button('提示').click()
  await expect(page.getByRole('status')).toContainText('心房')
  await button('收藏本题').click()
  await button('A P 波').click()
  await button('确认答案').click()
  await expect(page.getByRole('status')).toContainText('回答有误')
  await page.reload()
  await expect(button('我的收藏')).toContainText('1')
  await button('错题本').click()
  await button('B QRS').click()
  await button('确认答案').click()
  await expect(page.getByRole('status')).toContainText('答对了')
  await button('查看结果').click()
  await button('返回题库').click()
  await expect(button('错题本')).toBeDisabled()
  await expect(page.locator('.hero')).toContainText('50%')
  await button('我的收藏').click()
  await button('收藏本题').click()
  await expect(button('收藏本题')).toHaveAttribute('aria-pressed', 'false')
  await page.reload()
  await expect(button('我的收藏')).toBeDisabled()
})

test('窄屏完整练习与多选', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  await page.locator('.bank').first().click()
  for (const indexes of [[1], [0], [2], [2, 0]]) {
    for (const index of indexes) await page.locator('.choices button').nth(index).click()
    await page.getByText('确认答案').click()
    await expect(page.getByRole('status')).toContainText('答对了')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.locator('.primary').click()
  }
  await expect(page.locator('.summary')).toContainText('答对 4 题')
})

test('桌面 SQL 共用题干与判断题', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.locator('.bank').last().click()
  for (const index of [2, 2, 1, 1]) {
    await page.locator('.choices button').nth(index).click()
    await page.getByText('确认答案').click()
    await expect(page.getByRole('status')).toContainText('答对了')
    await page.locator('.primary').click()
  }
  await expect(page.locator('.summary')).toContainText('答对 4 题')
})
