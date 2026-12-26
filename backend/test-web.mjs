import { chromium, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'

const tmp = await mkdtemp(join(tmpdir(), 'shiti-web-'))
const url = 'http://127.0.0.1:18793'
let server
async function start() {
  server = spawn(
    'python',
    ['-m', 'uvicorn', 'backend.app:app', '--port', '18793', '--no-access-log'],
    {
      env: { ...process.env, SHITI_DB: join(tmp, 'test.sqlite3') },
      stdio: 'inherit',
    },
  )
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('启动失败')
    if (
      await fetch(url + '/api/session')
        .then((r) => r.ok)
        .catch(() => false)
    )
      return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw Error('服务启动超时')
}
async function stop() {
  if (server && server.exitCode === null) {
    const closed = once(server, 'exit')
    server.kill()
    await closed
  }
}
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER || undefined })
async function enter(name, register) {
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => console.error(e))
  await page.goto(url)
  if (register) await page.getByText(/去注册/).click()
  await page.getByLabel('账号', { exact: true }).fill(name)
  await page.getByLabel('密码', { exact: true }).fill('test1234')
  if (register) await page.getByLabel('确认密码', { exact: true }).fill('test1234')
  await page
    .getByRole('button', { name: register ? '注册并进入拾题' : '登录', exact: true })
    .click()
  await expect(page.getByText('立即开始', { exact: true })).toBeVisible({ timeout: 15000 })
  await page.getByText('刷题', { exact: true }).click()
  return page
}
const year = (page) => page.locator('.years button').filter({ hasText: '2024' })
try {
  await start()
  const page = await enter('test-one', true)
  if (process.env.SHITI_LIBRARY) {
    const { verifyLibrary } = await import('./test-library.mjs')
    await verifyLibrary(page)
  } else {
    const button = (name) => page.getByRole('button', { name, exact: true })
    await button('问拾题').click()
    const chat = page.getByRole('dialog', { name: '自由提问' })
    await expect(chat.getByLabel('查教材')).not.toBeChecked()
    await chat.getByLabel('查教材').check()
    await chat.getByLabel('追问').fill('心动周期')
    await button('发送问题').click()
    await expect(chat).toContainText('没有找到相关教材段落')
    await button('关闭答疑').click()
    await button('首页').click()
    await page.getByRole('button', { name: /教材知识库/ }).click()
    await button('AI 评估').click()
    await expect(page.getByText(/检索评估需要先导入教材/)).toBeVisible()
    await page.getByLabel('混合检索', { exact: true }).uncheck()
    await expect(page.getByText(/检索评估需要先导入教材/)).toBeHidden()
    await button('关闭教材').click()
    await button('刷题').click()
  }
  await year(page).click()
  const bookmark = page.getByRole('button', { name: '收藏本题', exact: true })
  await bookmark.click()
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.choices button').first().click()
  const answer = page.waitForResponse((r) => r.url().endsWith('/api/answers'))
  await page.getByText('确认答案').click()
  expect((await answer).status()).toBe(200)
  if (process.env.SHITI_LIBRARY) {
    await page.getByRole('button', { name: '问拾题', exact: true }).click()
    await page.getByText('切换到自由提问').click()
    await expect(page.locator('.chat-dialog')).toContainText('换一种解释')
    await page.getByText('返回本题答疑').click()
    await expect(page.locator('.chat-dialog')).not.toContainText('换一种解释')
    await page.getByLabel('查教材', { exact: false }).check()
    await page.getByLabel('追问').fill('帮我写代码')
    await page.getByLabel('发送问题').click()
    await expect(page.locator('.chat-dialog [role=alert]')).toContainText('只能解答当前题目')
    await page.getByLabel('追问').fill('为什么不选 A？')
    await page.getByLabel('发送问题').click()
    await expect(page.locator('.chat-dialog .passages summary').first()).toBeVisible({ timeout: 30000 })
    await page.getByLabel('关闭答疑').click()
  }
  await page.locator('.back').click()
  await expect(year(page)).toContainText('已练 1 题')
  await page.context().close()
  await stop()
  await start()
  const second = await enter('test-one', false)
  await expect(year(second)).toContainText('已练 1 题')
  const other = await enter('test-two', true)
  await expect(year(other)).not.toContainText('已练 1 题')
  const api = second.context().request
  const user = await (await api.get(url + '/api/session')).json()
  const headers = { 'X-Shiti-User': user.id }
  const backup = await (await api.get(url + '/api/progress', { headers })).json()
  expect(backup.results).toHaveLength(1)
  expect(backup.bookmarks).toEqual([backup.results[0].id])
  expect(backup.draft.index).toBe(1)
  expect((await other.context().request.get(url + '/api/progress', { headers })).status()).toBe(401)
  const post = (path, data) => api.post(url + '/api/' + path, { data, headers })
  // 并发读写让请求的创建、查询、提交和关闭分布到不同工作线程。
  const burst = await Promise.all(
    Array.from({ length: 24 }, (_, i) =>
      i % 2 ? post('settings', { seconds: 1 }) : api.get(url + '/api/progress', { headers }),
    ),
  )
  for (const response of burst) expect(response.status()).toBe(200)
  const updated = await (await api.get(url + '/api/session')).json()
  expect(updated.elapsed).toBe(backup.elapsed + 12)
  const data = { items: [{ id: '306-2026-1', picks: [3] }], requestId: crypto.randomUUID() }
  const responses = await Promise.all([post('answers', data), post('answers', data)])
  for (const response of responses)
    expect((await response.json()).records['306-2026-1'].passes).toBe(1)
  // 恢复在写入中途失败时，原账号的成绩和学习时长都应保留。
  const before = await (await api.get(url + '/api/progress', { headers })).json()
  const invalid = { ...backup, results: [...backup.results, backup.results[0]] }
  expect((await post('restore', invalid)).status()).toBe(400)
  expect(await (await api.get(url + '/api/progress', { headers })).json()).toEqual(before)
  expect((await post('restore', backup)).status()).toBe(200)
  expect(await (await api.get(url + '/api/progress', { headers })).json()).toEqual(backup)
  await second.reload()
  await second.getByText('继续上次答题').click()
  await expect(second.locator('.caption')).toContainText('2024 年')
  await expect(second.getByRole('button', { name: '收藏本题' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  console.log('通过：网页作答、收藏、重启续答、账号隔离、并发读写、重复提交与备份恢复')
} finally {
  await browser.close()
  await stop()
  await rm(tmp, { recursive: true, force: true })
}
