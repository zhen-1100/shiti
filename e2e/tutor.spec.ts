import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import { registerAndEnter, clickButton } from './helpers'

test('接入自有 API、网页密钥仅在内存中使用、本题追问与断开清除', async ({ page }) => {
  const calls: any[] = []
  await page.route('https://tutor.example.org/v1/chat/completions', async (route) => {
    const request = route.request()
    expect(request.headers()['authorization']).toBe('Bearer fake-for-test')
    calls.push(request.postDataJSON())
    await route.fulfill({
      json: { choices: [{ message: { content: '已收到本题资料 ' + calls.length } }] },
    })
  })
  await registerAndEnter(page)
  await clickButton(page, '我的')
  await page.locator('.coach').click()
  await page.getByLabel('接口地址').fill('https://tutor.example.org/v1')
  await page.getByLabel('API Key', { exact: true }).fill('fake-for-test')
  await clickButton(page, '测试连接')
  await expect(page.getByRole('status')).toContainText('连接成功')
  await clickButton(page, '启用')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('fake-for-test')
  await clickButton(page, '首页')
  await clickButton(page, '立即开始')
  await clickButton(page, '问拾题')
  await clickButton(page, '给个提示')
  await expect(page.locator('.assistant')).toContainText('已收到本题资料 2', { timeout: 15000 })
  expect(calls[1].messages[1].content).not.toContain('参考答案')
  await page.getByLabel('追问').fill('换一种解释')
  await clickButton(page, '发送问题')
  await expect(page.locator('.assistant').last()).toContainText('已收到本题资料 3')
  expect(calls[2].messages.at(-2).content).toContain('已收到本题资料 2')
  await clickButton(page, '关闭答疑')
  await page.locator('.back').click()
  await clickButton(page, '我的')
  await page.locator('.coach').click()
  const input = page.getByLabel('API Key', { exact: true })
  await expect(input).toHaveValue('fake-for-test')
  await clickButton(page, 'DeepSeek')
  await expect(input).toHaveValue('')
  await clickButton(page, '测试连接')
  await expect(page.getByRole('status')).toContainText('有效的 API Key')
  await input.fill('another-dummy')
  await page.getByLabel('接口地址').fill('https://test.invalid/v1')
  await expect(input).toHaveValue('')
  await page.reload()
  await clickButton(page, '我的')
  await page.locator('.coach').click()
  await expect(input).toHaveValue('')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('fake-for-test')
})

test('AI 气泡渲染 Markdown 不显示原始星号，未完整结束的流式回答保留并持久化', async ({ page }) => {
  let calls = 0
  await page.route('https://tutor.example.org/v1/chat/completions', async (route) => {
    calls++
    if (calls === 1) {
      await route.fulfill({
        contentType: 'text/event-stream',
        body:
          'data: {"choices":[{"delta":{"content":"## 核心考点\\n这是 **关键内容** 的讲解"}}]}\n\n' +
          'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
      })
    } else {
      // 网络中途断开：只有正文分片，没有 finish_reason 也没有 [DONE]。
      await route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"choices":[{"delta":{"content":"只收到前半段讲解"}}]}\n\n',
      })
    }
  })
  await registerAndEnter(page)
  await clickButton(page, '立即开始')
  await page.locator('.choices button').nth(1).click()
  await clickButton(page, '确认答案')
  await clickButton(page, '问拾题')
  await clickButton(page, '接入 API')
  await page.getByLabel('接口地址').fill('https://tutor.example.org/v1')
  await page.getByLabel('API Key', { exact: true }).fill('fake-markdown')
  await clickButton(page, '启用')

  await page.getByLabel('追问').fill('请详细讲解这道题')
  await clickButton(page, '发送问题')
  const firstBubble = page.locator('.assistant').last()
  await expect(firstBubble).toContainText('关键内容', { timeout: 15000 })
  await expect(firstBubble.locator('strong')).toHaveText('关键内容')
  await expect(firstBubble.locator('h3')).toContainText('核心考点')
  await expect(firstBubble).not.toContainText('**')
  await expect(page.locator('.user-bubble').last()).toHaveText('请详细讲解这道题')

  // 答前安全校验可能触发后续核对请求，追加追问用独立路由序号：直接再发一条追问。
  await page.getByLabel('追问').fill('继续讲下一段')
  await clickButton(page, '发送问题')
  await expect(page.locator('.assistant').last()).toContainText('只收到前半段讲解', {
    timeout: 15000,
  })
  await expect(page.locator('.messages')).toContainText('未完整结束')

  // 关闭再打开后仍显示已生成片段，且已写入本机 IndexedDB 对话记录。
  await clickButton(page, '关闭答疑')
  await clickButton(page, '问拾题')
  await expect(page.locator('.messages')).toContainText('只收到前半段讲解', { timeout: 15000 })
  const savedChats = await page.evaluate(
    () =>
      new Promise<Array<{ history: { role: string; content: string }[] }>>((resolve, reject) => {
        const open = indexedDB.open(
          'shiti-' + JSON.parse(localStorage.getItem('shiti:auth:session')!).accountId,
        )
        open.onsuccess = () => {
          const tx = open.result.transaction('chats', 'readonly')
          const req = tx.objectStore('chats').getAll()
          req.onsuccess = () => {
            open.result.close()
            resolve(req.result)
          }
          req.onerror = () => reject(req.error)
        }
        open.onerror = () => reject(open.error)
      }),
  )
  expect(
    savedChats.some((row) =>
      row.history?.some(
        (turn) => turn.role === 'assistant' && turn.content.includes('只收到前半段讲解'),
      ),
    ),
  ).toBe(true)
})

test('历年题与考点共用记录，离线相似题可查看', async ({ page }) => {
  test.skip(!existsSync('src/local/guide.json'), '需本机资料')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('考点顺序').click()
  await page.getByLabel('搜索考点').fill('绪论')
  await page.locator('details button').first().click()
  await page.screenshot({ path: '.local/exam4.png' })
  const year = (await page.locator('.caption').innerText()).match(/\d{4}/)![0]
  await clickButton(page, '问拾题')
  await clickButton(page, '找相似题')
  await expect(page.locator('.messages details').first()).toBeVisible({ timeout: 15000 })
  await page.screenshot({ path: '.local/chat4.png' })
  await page.getByLabel('关闭答疑').click()
  await page.locator('.choices button').first().click()
  await page.getByText('确认答案').click()
  await page.locator('.back').click()
  await page.getByText('历年真题').click()
  const chip = page.locator('.years button').filter({ hasText: year })
  await expect(chip).toContainText('已练 1 题')
  await chip.click()
  await expect(page.locator('.choices')).toBeVisible()
})

test('提示不附相似题、追问后旧相似题不丢且重开仍在、头像位置与图标及自我介绍正确', async ({
  page,
}) => {
  test.skip(!existsSync('src/local/guide.json'), '需本机资料')
  await registerAndEnter(page)
  await clickButton(page, '刷题')
  await clickButton(page, '考点顺序')
  await page.getByLabel('搜索考点').fill('绪论')
  await page.locator('details button').first().click()
  await clickButton(page, '问拾题')

  await expect(page.locator('.welcome-bubble')).toContainText('你好，我是拾题。')
  await expect(page.locator('.welcome-bubble')).not.toContainText('拾题辅导员')
  await expect(page.locator('.ai-avatar svg')).toHaveCount(0)
  await expect(page.locator('.msg-row').first().locator('.ai-avatar img')).toBeVisible()

  // 1. 离线提示只给提示，不带相关真题列表。
  await clickButton(page, '给个提示')
  await expect(page.locator('.assistant').last()).toContainText('提交后可以查看参考答案', {
    timeout: 15000,
  })
  await expect(page.locator('.related-list')).toHaveCount(0)

  // 2. 找相似题后生成相关真题卡片，归属本轮回复。
  await clickButton(page, '找相似题')
  await expect(page.locator('.related-list')).toHaveCount(1, { timeout: 15000 })
  const firstRelatedText = await page.locator('.related-list').innerText()

  // 3. 继续追问提示，旧的相似题卡片仍然留在上一轮回复下，不被顶掉或清空。
  await clickButton(page, '给个提示')
  await expect(page.locator('.assistant')).toHaveCount(3, { timeout: 15000 })
  await expect(page.locator('.related-list')).toHaveCount(1)
  expect(await page.locator('.related-list').innerText()).toBe(firstRelatedText)

  // 4. 头像位置：AI 头像在 AI 气泡左边，用户头像在气泡右边最外侧；AI 头像是图片不是星星图标。
  const aiRow = page.locator('.ai-row').nth(1)
  const aiAvatarBox = (await aiRow.locator('.ai-avatar').boundingBox())!
  const aiBubbleBox = (await aiRow.locator('.bubble').boundingBox())!
  expect(aiAvatarBox.x).toBeLessThan(aiBubbleBox.x)
  await expect(aiRow.locator('.ai-avatar img')).toBeVisible()

  const userRow = page.locator('.user-row').first()
  const userAvatarBox = (await userRow.locator('.user-avatar').boundingBox())!
  const userBubbleBox = (await userRow.locator('.user-bubble').boundingBox())!
  expect(userAvatarBox.x).toBeGreaterThan(userBubbleBox.x + userBubbleBox.width - 1)

  await expect(page.locator('.chat-foot [role="alert"]')).toHaveCount(0)
  await page.screenshot({ path: '.local/chat-fixed.png' })

  // 5. 直接读取 IndexedDB：每轮 sources 独立落盘，提示轮没有 sources。
  const savedRows = await page.evaluate(
    () =>
      new Promise<Array<{ history: Array<{ role: string; sources?: string[] }> }>>(
        (resolve, reject) => {
          const open = indexedDB.open(
            'shiti-' + JSON.parse(localStorage.getItem('shiti:auth:session')!).accountId,
          )
          open.onsuccess = () => {
            const req = open.result.transaction('chats', 'readonly').objectStore('chats').getAll()
            req.onsuccess = () => {
              open.result.close()
              resolve(req.result)
            }
            req.onerror = () => reject(req.error)
          }
          open.onerror = () => reject(open.error)
        },
      ),
  )
  const turns = savedRows.flatMap((r) => r.history)
  expect(turns.filter((t) => t.role === 'assistant' && t.sources?.length).length).toBe(1)
  expect(turns.filter((t) => t.role === 'assistant' && !t.sources?.length).length).toBe(2)

  // 6. 关闭再打开后，各轮相关的相似题仍按原归属显示。
  await clickButton(page, '关闭答疑')
  await clickButton(page, '问拾题')
  await expect(page.locator('.assistant')).toHaveCount(3, { timeout: 15000 })
  await expect(page.locator('.related-list')).toHaveCount(1)
  expect(await page.locator('.related-list').innerText()).toBe(firstRelatedText)
})

test('分层 Word 导入可预览、确认、再练习', async ({ page }) => {
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('AI 导题').click()
  const lines = [
    '题目部分',
    '1、测试题',
    'A. 是',
    'B. 否',
    '参考答案与解析',
    '第 1 题答案：A',
    '【解析】: 原文说明',
  ]
  const xml =
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    lines.map((l) => '<w:p><w:r><w:t>' + l + '</w:t></w:r></w:p>').join('') +
    '</w:body></w:document>'
  const buffer = Buffer.from(zipSync({ 'word/document.xml': strToU8(xml) }))
  await page.locator('input[type=file]').first().setInputFiles({
    name: '导题测试.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer,
  })
  await expect(page.locator('textarea')).toHaveValue(/答案：A/)
  await clickButton(page, '预览题目')
  await expect(page.locator('.import .detail')).toContainText('原文说明')
  await expect(page.locator('.import .detail')).toContainText('答案 A')
  await clickButton(page, '确认导入')
  await page.locator('.banks .bank').click()
  await expect(page.locator('.exercise h1')).toHaveText('测试题')
})
