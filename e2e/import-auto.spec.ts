import { test, expect } from '@playwright/test'
import { registerAndEnter, clickButton } from './helpers'

test('选择文件先停在文字页，点预览题目才进预览；粘贴不自动跳预览', async ({ page }) => {
  await registerAndEnter(page)
  await clickButton(page, '刷题')
  await clickButton(page, 'AI 导题')

  const txt = [
    '第1题下列哪项属于关系型数据库',
    'a. MySQL',
    'b. HTML',
    '答案：a',
    '',
    '2. 人体最大的器官是（c）',
    'A. 肝',
    'B. 心脏',
    'C. 皮肤',
    '',
    '3. 没写完的第三题',
  ].join('\n')
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: '期末复习.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(txt),
    })

  // 文件读完后仍在图 2 文字页，不自动跳预览。
  await expect(page.getByLabel('题目内容')).toHaveValue(/答案：A/)
  await expect(page.getByLabel('题目内容')).toHaveValue(/MySQL/)
  await expect(page.locator('.import .detail')).toHaveCount(0)
  await page.screenshot({ path: '.local/import-after-upload.png' })

  // 点「预览题目」才进入图 1 预览，跳过残片不阻塞导入。
  await clickButton(page, '预览题目')
  await expect(page.locator('.import .detail')).toHaveCount(2)
  await expect(page.locator('.import h3')).toContainText('2 题')
  await expect(page.locator('.skip-box')).toContainText('另有 1 段')
  await page.getByText('查看未识别的 1 段原文').click()
  await expect(page.locator('.skip-box pre')).toContainText('没写完的第三题')
  await page.screenshot({ path: '.local/import-auto-skip.png', fullPage: true })

  await clickButton(page, '确认导入')
  await expect(page.locator('.banks')).toContainText('期末复习')

  // 粘贴文字同样留在文字页，手动点预览题目才进预览。
  await clickButton(page, 'AI 导题')
  await page.getByLabel('题目内容').fill('粘贴题干\nA. 甲\nB. 乙\n答案：B')
  await expect(page.locator('.import .detail')).toHaveCount(0)
  await clickButton(page, '预览题目')
  await expect(page.locator('.import .detail')).toHaveCount(1)
  await expect(page.locator('.import .detail')).toContainText('粘贴题干')
  await expect(page.locator('.import .detail')).toContainText('答案 B')
})

test('接入 API 预设默认模型为 qwen4-max 与 Deepseek-V4.1-flash', async ({ page }) => {
  await registerAndEnter(page)
  await clickButton(page, '立即开始')
  await clickButton(page, '问拾题')
  await clickButton(page, '接入 API')

  const dialog = page.getByRole('dialog', { name: '接入 API' })
  await dialog.getByRole('button', { name: '阿里云百炼', exact: true }).click()
  await expect(page.getByLabel('模型名称')).toHaveValue('qwen4-max')
  await dialog.getByRole('button', { name: 'DeepSeek', exact: true }).click()
  await expect(page.getByLabel('模型名称')).toHaveValue('Deepseek-V4.1-flash')
  await page.screenshot({ path: '.local/api-presets.png' })
  await page.getByLabel('关闭配置').click()
})

test('夜间模式下成绩报告的错误标签、错误选项与「你的选择」保持高对比', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await registerAndEnter(page)
  await page.getByLabel('切换深色').click()
  await expect(page.locator('html')).toHaveClass('dark')

  await clickButton(page, '立即开始')
  await page.locator('.grading-bar').getByRole('button', { name: '模考', exact: true }).click()
  // 第 1 题正确答案为 B，故意选 A 制造错题。
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '下一题')
  await clickButton(page, '答题卡')
  await page.locator('.paper-dialog').getByRole('button', { name: '交卷', exact: true }).click()
  await clickButton(page, '确认交卷')
  await expect(page.locator('.result-view')).toBeVisible()

  const wrongRow = page.locator('.review-options li.opt-wrong').first()
  const badTag = page.locator('.tag-bad').first()
  await expect(wrongRow).toBeVisible()
  await expect(badTag).toBeVisible()

  const colors = await page.evaluate(() => {
    const row = document.querySelector('.review-options li.opt-wrong')!
    const tag = document.querySelector('.tag-bad')!
    const em = row.querySelector('em')!
    const cs = getComputedStyle(row)
    return {
      rowBg: cs.backgroundColor,
      rowColor: cs.color,
      tagBg: getComputedStyle(tag).backgroundColor,
      tagColor: getComputedStyle(tag).color,
      emColor: getComputedStyle(em).color,
    }
  })
  expect(colors.rowBg).toBe('rgb(73, 42, 40)')
  expect(colors.tagBg).toBe('rgb(73, 42, 40)')
  expect(colors.rowColor).toBe('rgb(255, 181, 168)')
  expect(colors.tagColor).toBe('rgb(255, 181, 168)')
  expect(colors.emColor).toBe('rgb(255, 181, 168)')

  await page.locator('.review-panel').scrollIntoViewIfNeeded()
  await page.locator('.review-panel').screenshot({ path: '.local/result-dark-fixed.png' })
})

test('AI 整理不再限制 6000 字，长文可直接进入确认发送', async ({ page }) => {
  await page.route('https://example.org/v1/chat/completions', async (route) => {
    await route.fulfill({
      json: { choices: [{ message: { content: '例题\nA. 甲\nB. 乙\n答案：A' } }] },
    })
  })
  await registerAndEnter(page)
  await clickButton(page, '我的')
  await page.locator('.coach').click()
  await page.getByLabel('接口地址').fill('https://example.org/v1')
  await page.getByLabel('API Key', { exact: true }).fill('fake-key')
  await clickButton(page, '启用')

  await clickButton(page, '刷题')
  await clickButton(page, 'AI 导题')
  const longText = Array.from(
    { length: 260 },
    (_, i) => `${i + 1}. 这是一道长度超过原限制的模拟题干内容第${i + 1}题\nA. 甲\nB. 乙\n答案：A`,
  ).join('\n\n')
  expect(longText.length).toBeGreaterThan(6000)
  await page.getByLabel('题目内容').fill(longText)
  await clickButton(page, 'AI 整理')
  await expect(page.getByRole('dialog', { name: '确认发送' })).toBeVisible()
  await expect(page.locator('.import')).not.toContainText('不超过 6000')
  await clickButton(page, '取消')
})
