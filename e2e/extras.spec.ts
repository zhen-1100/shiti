import { test, expect } from '@playwright/test'
import { registerAndEnter, clickButton } from './helpers'

test('离线照片及扫描 PDF 识别', async ({ page, context }) => {
  test.setTimeout(110000)
  await registerAndEnter(page)
  const external: string[] = []
  await context.route('**/*', (r) => {
    if (new URL(r.request().url()).hostname !== '127.0.0.1') {
      external.push(r.request().url())
      return r.abort()
    }
    return r.continue()
  })
  const uri = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 850
    canvas.height = 340
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 850, 340)
    ctx.font = '38px Microsoft YaHei'
    ctx.fillStyle = '#111'
    ;['1. 哪个是关系型数据库？', 'A. MySQL', 'B. HTML', '答案: A'].forEach((s, i) =>
      ctx.fillText(s, 45, 70 + i * 69),
    )
    return canvas.toDataURL()
  })
  const scan = await context.newPage()
  await scan.setContent(
    '<style>@page{margin:0}body{margin:0}</style><img width="850" src="' + uri + '">',
  )
  const pdf = await scan.pdf({ width: '850px', height: '350px' })
  await scan.close()
  for (const file of [
    { name: '图片.png', mimeType: 'image/png', buffer: Buffer.from(uri.split(',')[1], 'base64') },
    { name: '扫描.pdf', mimeType: 'application/pdf', buffer: pdf },
  ]) {
    await page.reload()
    await page.getByText('刷题', { exact: true }).click()
    await page.getByText('AI 导题', { exact: true }).click()
    await page.locator('input[type=file]').first().setInputFiles(file)
    await expect(page.locator('textarea')).toHaveValue(/HTML/i, { timeout: 40000 })
    await clickButton(page, '预览题目')
    await expect(page.locator('.import .detail')).toContainText('关系型数据库')
    await expect(page.locator('.import .detail')).toContainText('答案 A')
  }
  expect(external).toEqual([])
})

test('导题校对、重复提示、备份恢复与垃圾桶删除确认', async ({ page }) => {
  await registerAndEnter(page)
  await clickButton(page, '刷题')
  await clickButton(page, 'AI 导题')
  await page.locator('.import').getByLabel('题库名称').fill('自测')
  await page.getByLabel('题目内容').fill('判断题\n答案：正确\n\n判断题\n答案：正确')
  await clickButton(page, '预览题目')
  await expect(page.getByRole('status')).toContainText('重复')
  await page.getByText('编辑', { exact: true }).last().click()
  await page.getByLabel('本题内容').fill('第二道题\n答案：错误')
  await clickButton(page, '保存修改')
  await clickButton(page, '确认导入')

  await clickButton(page, '我的')
  await clickButton(page, '设置')
  const download = page.waitForEvent('download')
  await clickButton(page, '导出备份')
  const path = await (await download).path()
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(path)
  await expect(page.getByRole('dialog')).toContainText('1 个题库')
  await clickButton(page, '确认覆盖恢复')
  await expect(page.getByText('立即开始')).toBeVisible()
  await clickButton(page, '刷题')
  await clickButton(page, '自定义')
  await expect(page.locator('.banks')).toContainText('自测')

  await clickButton(page, '删除 自测')
  await expect(page.getByRole('dialog')).toContainText('删除后无法恢复')
  await clickButton(page, '取消')
  await expect(page.locator('.banks')).toContainText('自测')

  await clickButton(page, '删除 自测')
  await clickButton(page, '确认删除')
  await expect(page.locator('.empty-custom')).toBeVisible()
})

test('复习计划及对话按题、按模式保存，流式返回后可清除', async ({ page }) => {
  await page.route('https://example.org/v1/chat/completions', async (route) => {
    expect(route.request().postDataJSON().stream).toBe(true)
    await route.fulfill({
      contentType: 'text/event-stream',
      body: 'data: {"choices":[{"delta":{"content":"分段讲解"}}]}\n\ndata: [DONE]\n\n',
    })
  })
  await registerAndEnter(page)
  await clickButton(page, '立即开始')
  await page.locator('.choices button').first().click()
  await clickButton(page, '确认答案')
  await clickButton(page, '问拾题')
  await clickButton(page, '接入 API')
  await page.getByLabel('接口地址').fill('https://example.org/v1')
  await page.getByLabel('API Key', { exact: true }).fill('fake')
  await clickButton(page, '启用')
  await clickButton(page, '讲解考点')
  await expect(page.locator('.assistant')).toContainText('分段讲解', { timeout: 15000 })
  await expect(page.getByLabel('追问')).toBeVisible()
  await clickButton(page, '关闭答疑')
  await page.locator('.back').click()
  await clickButton(page, '我的')
  await clickButton(page, '学习报告')
  await page
    .getByRole('button', { name: /复习这组/ })
    .first()
    .click()
  await clickButton(page, '问拾题')
  await expect(page.locator('.messages')).not.toContainText('分段讲解')
  await clickButton(page, '关闭答疑')
  await clickButton(page, '背题')
  await clickButton(page, '问拾题')
  await expect(page.locator('.assistant')).toContainText('分段讲解')
  await clickButton(page, '清空本题对话')
  await expect(page.locator('.assistant')).toHaveCount(0)
})
