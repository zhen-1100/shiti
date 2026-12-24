import { expect, type Page } from '@playwright/test'

export const TEST_PASSWORD = '123456'

// 每个 Playwright 测试运行在独立浏览器上下文（localStorage/IndexedDB 均为空），直接注册首账号进入。
export async function registerAndEnter(page: Page, username = 'tester', password = TEST_PASSWORD) {
  await page.goto('/')
  await page.getByRole('button', { name: /去注册/ }).click()
  await page.getByLabel('账号', { exact: true }).fill(username)
  await page.getByLabel('密码', { exact: true }).fill(password)
  await page.getByLabel('确认密码', { exact: true }).fill(password)
  await page.getByRole('button', { name: '注册并进入拾题' }).click()
  await expect(page.getByRole('button', { name: '立即开始' })).toBeVisible({ timeout: 20000 })
}

// 在旧版游客库（'shiti'）里写入 v1 结构数据，验证首账号注册时的继承与 IndexedDB 自动升级。
export async function seedLegacyGuestDb(
  page: Page,
  seed: {
    results?: { id: string; attempts: number; passes: number; lastCorrect: boolean; at: number }[]
    bookmarks?: string[]
  },
) {
  await page.route('**/previous', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>legacy seed</title>' }),
  )
  await page.goto('/previous')
  await page.evaluate(async (value) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('shiti', 1)
      req.onupgradeneeded = () => {
        req.result.createObjectStore('results', { keyPath: 'id' })
        req.result.createObjectStore('bookmarks')
      }
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction(['results', 'bookmarks'], 'readwrite')
        for (const row of value.results ?? []) tx.objectStore('results').put(row)
        for (const id of value.bookmarks ?? []) tx.objectStore('bookmarks').put(id, id)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onabort = () => reject(tx.error)
      }
      req.onerror = () => reject(req.error)
    })
  }, seed)
}

export function clickButton(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).click()
}
