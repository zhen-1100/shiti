import { test, expect } from '@playwright/test'
import { registerAndEnter, clickButton } from './helpers'

test('安卓桥模拟：旧版配置迁移、刷新恢复、断开后移除，失败时不回写明文', async ({ page }) => {
  await registerAndEnter(page)
  const store = new Map<string, string>()
  let fail = false
  await page.exposeFunction('mockVault', (name: string, args: { id: string; value: string }) => {
    if (name === 'save') {
      if (fail) throw Error('存储不可用')
      store.set(args.id, args.value)
    }
    if (name === 'clear') store.delete(args.id)
    return { value: store.get(args.id) }
  })
  await page.addInitScript(() => {
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: [
          {
            name: 'ApiVault',
            methods: ['save', 'read', 'clear'].map((name) => ({ name, rtype: 'promise' })),
          },
        ],
        nativePromise: async (plugin: string, name: string, args: any) =>
          plugin === 'ApiVault' ? (window as any).mockVault(name, args) : {},
      },
    })
  })
  const id = await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('shiti:auth:users')!)[0].id
    localStorage.setItem(
      'shiti:' + id + ':api',
      JSON.stringify({ base: 'https://provider.invalid/v1', model: 'test', key: 'dummy-previous' }),
    )
    return id
  })
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.reload()
    await clickButton(page, '我的')
    await page.locator('.coach').click()
    await expect(page.getByLabel('API Key', { exact: true })).toHaveValue('dummy-previous')
    expect(store.has(id)).toBe(true)
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('dummy-previous')
  }
  await clickButton(page, '断开并清除配置')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(store.size).toBe(0)
  fail = true
  await page.locator('.coach').click()
  await page.getByLabel('API Key', { exact: true }).fill('dummy-next')
  await clickButton(page, '启用')
  await expect(page.getByRole('status')).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('dummy-next')
})
