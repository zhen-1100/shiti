import { existsSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { registerAndEnter, seedLegacyGuestDb, clickButton } from './helpers'

test('答错、收藏、刷新、错题重练和移出错题本', async ({ page }) => {
  await registerAndEnter(page)
  const button = (name: string) =>
    name === '错题复习'
      ? page.getByRole('button', { name: /^错题复习/ })
      : page.getByRole('button', { name, exact: true })
  await page.screenshot({ path: '.local/home.png', fullPage: false })
  await clickButton(page, '立即开始')
  await page.screenshot({ path: '.local/practice.png', fullPage: false })
  await expect(button('确认答案')).toBeDisabled()
  await expect(page.getByRole('button', { name: '提示', exact: true })).toHaveCount(0)
  await expect(page.locator('.paper-actions .tool-icon')).toHaveCount(1)
  await page.screenshot({ path: '.local/practice.png', fullPage: false })
  await button('收藏本题').click()
  await button('A 血糖升高导致胰岛素分泌增加').click()
  await button('确认答案').click()
  await expect(page.getByRole('status')).toContainText('回答有误')
  await page.reload()
  await expect(button('错题复习')).toContainText('1')
  await button('错题复习').click()
  await button('D 婴儿吮吸母亲乳头导致乳腺分泌乳汁').click()
  await button('确认答案').click()
  await expect(page.getByRole('status')).toContainText('答对了')
  await button('查看结果').click()
  await expect(page.locator('.result-view')).toContainText('答对 1 题')
  await button('返回题库').click()
  await page.locator('nav.tab-bar').getByText('首页').click()
  await expect(button('错题复习')).toBeDisabled()
  await expect(page.locator('.metrics')).toContainText('50%')
  await page.locator('nav.tab-bar').getByText('收藏').click()
  await button('全部练习').click()
  await button('收藏本题').click()
  await expect(button('收藏本题')).toHaveAttribute('aria-pressed', 'false')
  await page.reload()
  await page.locator('nav.tab-bar').getByText('收藏').click()
  await expect(page.locator('.list')).toContainText('共 0 道')
})

test('窄屏完整练习并生成成绩报告', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await registerAndEnter(page)
  await clickButton(page, '立即开始')
  // 每日推荐前 4 题：2026 年第 1–4 题，正确答案依次为 D、B、B、C。
  for (const indexes of [[3], [1], [1], [2]]) {
    for (const index of indexes) await page.locator('.choices button').nth(index).click()
    await clickButton(page, '确认答案')
    await expect(page.getByRole('status')).toContainText('答对了')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.locator('.exercise .paper-actions > .primary').click()
  }
  await expect(page.locator('.result-view')).toContainText('答对 4 题')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('桌面宽屏练习：B 型与 X 型多选（首账号继承游客收藏）', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await seedLegacyGuestDb(page, {
    bookmarks: ['306-2026-1', '306-2026-2', '306-2026-116', '306-2026-153'],
  })
  await registerAndEnter(page)
  await page.locator('nav.tab-bar').getByText('收藏').click()
  await expect(page.locator('.q-card')).toHaveCount(4)
  await clickButton(page, '全部练习')
  // 收藏按题库顺序展示：2026-1（D）、2026-2（B）、2026-116（B 型，A）、2026-153（X 型，A、C）。
  for (const indexes of [[3], [1], [0], [0, 2]]) {
    for (const index of indexes) await page.locator('.choices button').nth(index).click()
    await clickButton(page, '确认答案')
    await expect(page.getByRole('status')).toContainText('答对了')
    await page.locator('.exercise .paper-actions > .primary').click()
  }
  await expect(page.locator('.result-view')).toContainText('答对 4 题')
})

test('倒计时、跨月日历、主题与断点续答', async ({ page }) => {
  await registerAndEnter(page)
  await page.getByLabel('设置考研日期').click()
  await page.locator('input[type=date]').fill('2030-12-20')
  await page.getByText('保存', { exact: true }).click()
  await expect(page.locator('.number')).not.toContainText('-')
  await page.getByLabel('上个月').click()
  await page.getByLabel('下个月').click()
  await clickButton(page, '立即开始')
  await page.locator('.choices button').first().click()
  await clickButton(page, '确认答案')
  await clickButton(page, '下一题')
  await page.locator('.choices button').last().click()
  await page.locator('.back').click()
  await page.reload()
  await expect(page.locator('.number')).toBeVisible()
  await expect(page.locator('.legend')).toContainText('1 题')
  await expect(page.getByText('继续上次答题')).toBeVisible()
  await page.screenshot({ path: '.local/resume.png', fullPage: false })
  await page.getByLabel('切换深色').click()
  await page.reload()
  await expect(page.locator('html')).toHaveClass('dark')
  await page.screenshot({ path: '.local/dark.png' })
  await page.locator('.calendar').scrollIntoViewIfNeeded()
  await page.screenshot({ path: '.local/calendar.png' })
  await page.getByText('继续上次答题').click()
  await expect(page.locator('.choices button').last()).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.paper-pager b')).toHaveText('2 / 4')
})

test('考点顺序只展示六科，自定义库与空状态不混入', async ({ page }) => {
  await page.setViewportSize({ width: 679, height: 721 })
  await registerAndEnter(page)
  await page.locator('nav.tab-bar').getByText('刷题').click()
  await page.getByText('考点顺序').click()
  const bank = page.locator('.bank-screen')
  await expect(bank.locator('summary')).toHaveCount(6)
  await expect(bank.locator('.banks, .empty-custom')).toHaveCount(0)
  await page.getByText('自定义', { exact: true }).click()
  await expect(bank.locator('.empty-custom')).toBeVisible()
  await page.getByText('考点顺序').click()
  await expect(bank.locator('.empty-custom')).toHaveCount(0)
})

test('年份入口与本机导题', async ({ page }) => {
  await registerAndEnter(page)
  await page.locator('nav.tab-bar').getByText('刷题').click()
  if (existsSync('src/local/2024.json')) await expect(page.locator('.years button')).toHaveCount(39)
  await expect(page.getByText('更早年份')).toHaveCount(0)
  await page.screenshot({ path: '.local/bank.png' })

  await page.getByText('AI 导题').click()
  await page.getByText('填入示例').click()
  await clickButton(page, '预览题目')
  await clickButton(page, '确认导入')
  await expect(page.locator('.banks .bank')).toContainText('数据库复习')
  await page.reload()
  await page.locator('nav.tab-bar').getByText('刷题').click()
  await page.getByText('自定义', { exact: true }).click()
  await page.getByText('数据库复习').click()
  await expect(page.locator('.choices')).toContainText('MySQL')
  await page.locator('.back').click()
  await expect(page.getByText('数据库复习')).toBeVisible()
})

test('旧版 v1 游客库自动升级并完整继承给首个注册账号', async ({ page }) => {
  await seedLegacyGuestDb(page, {
    results: [{ id: '306-2026-1', attempts: 3, passes: 2, lastCorrect: false, at: Date.now() }],
    bookmarks: ['306-2026-1'],
  })
  await registerAndEnter(page)
  await expect(page.locator('.metrics')).toContainText('67%')
  await expect(page.locator('.legend')).toContainText('1 题')
  await page.locator('nav.tab-bar').getByText('收藏').click()
  await expect(page.locator('.q-card')).toHaveCount(1)
})
