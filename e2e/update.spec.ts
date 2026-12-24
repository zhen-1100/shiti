import { test, expect } from '@playwright/test'
import { registerAndEnter } from './helpers'
test('模拟安卓启动检查、稍后更新、手动检查、下载和安装授权', async ({ page }) => {
  await page.addInitScript(() => {
    const saved = { permission: true }
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: [
          {
            name: 'AppUpdate',
            methods: ['channel', 'install', 'download', 'removeListener', 'addListener'].map(
              (name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' }),
            ),
          },
          { name: 'CapacitorHttp', methods: [{ name: 'get', rtype: 'promise' }] },
        ],
        nativeCallback: () => 1,
        nativePromise: async (_plugin: string, name: string, args: any) => {
          if (name === 'channel') return { name: 'release' }
          if (name === 'get')
            return {
              status: 200,
              data: {
                tag_name: 'v9.0.0',
                body: '更新测试',
                assets: [
                  {
                    name: 'shiti-9.0.0-release.apk',
                    size: 1024,
                    digest: 'sha256:' + 'a'.repeat(64),
                  },
                ],
              },
            }
          if (name === 'download' && args.version !== '9.0.0') throw Error('错误版本')
          if (name === 'install') {
            const permission = saved.permission
            saved.permission = false
            return { permission }
          }
        },
      },
    })
  })
  await registerAndEnter(page)
  const click = async (name: string) => page.getByRole('button', { name, exact: true }).click()
  await expect(page.getByText('发现新版本 9.0.0')).toBeVisible({ timeout: 20000 })
  await click('稍后再说')
  await click('我的')
  await click('检查更新')
  await click('立即更新')
  await expect(page.getByRole('status')).toContainText('允许拾题')
  await click('继续安装')
  await expect(page.getByRole('status')).toContainText('已校验')
  // 模拟用户稍后未更新就退出，下次冷启动进入应用仍自动弹出新版本提示。
  await page.reload()
  await expect(page.getByText('发现新版本 9.0.0')).toBeVisible({ timeout: 20000 })
})
