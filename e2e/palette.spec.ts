import { expect, test } from '@playwright/test'
import { registerAndEnter, clickButton } from './helpers'

test('设置下方可切换整套主题颜色，浅色与深色同步换色并跨重启保留', async ({ page }) => {
  await registerAndEnter(page)

  async function readVars() {
    return page.locator('html').evaluate((root) => {
      const s = getComputedStyle(root)
      return {
        palette: root.dataset.palette,
        green: s.getPropertyValue('--green').trim(),
        btn: s.getPropertyValue('--btn').trim(),
        light: s.getPropertyValue('--light').trim(),
        surface: s.getPropertyValue('--surface').trim(),
        pageBg: s.getPropertyValue('--page-bg').trim(),
        bubbleBg: s.getPropertyValue('--bubble-bg').trim(),
      }
    })
  }

  const pineLight = await readVars()
  expect(pineLight.btn).toBe('#145e50')

  await page.locator('nav.tab-bar').getByText('我的').click()
  const menuButtons = page.locator('.menu > button')
  const names = await menuButtons.allInnerTexts()
  const settingsIdx = names.findIndex((t) => t.includes('设置'))
  expect(settingsIdx).toBeGreaterThan(-1)
  expect(names[settingsIdx + 1]).toContain('主题颜色')

  // 也从「设置」弹窗内的「深色模式」下方进入一次
  await menuButtons.nth(settingsIdx).click()
  const dialog = page.locator('dialog.profile-dialog')
  const rows = dialog.locator('.setting-row')
  const rowTexts = await rows.allInnerTexts()
  const darkIdx = rowTexts.findIndex((t) => t.includes('深色模式'))
  expect(rowTexts[darkIdx + 1]).toContain('主题颜色')
  await rows.nth(darkIdx + 1).click()
  await expect(dialog.getByRole('heading', { name: '主题颜色' })).toBeVisible()

  await page.screenshot({ path: '.local/theme-picker.png' })
  await dialog.getByRole('button', { name: /静谧蓝/ }).click()
  const blueLight = await readVars()
  expect(blueLight.palette).toBe('blue')
  expect(blueLight.btn).toBe('#1b5e9e')
  expect(blueLight.light).toBe('#e8f2fc')
  expect(blueLight.pageBg).not.toBe(pineLight.pageBg)

  // 验证主按钮真的渲染为新主题色
  await dialog.locator('button[aria-label="关闭"]').click()
  await expect(dialog).not.toBeVisible()
  await page.locator('nav.tab-bar').getByText('首页').click()
  await clickButton(page, '立即开始')
  await page.locator('.choices button').first().click()
  await expect(page.getByRole('button', { name: '确认答案' })).toHaveCSS(
    'background-color',
    'rgb(27, 94, 158)',
  )
  await page.screenshot({ path: '.local/theme-blue-practice.png' })
  await page.locator('.back').click()

  // 深色模式下也换整套蓝配色
  await page.locator('nav.tab-bar').getByText('首页').click()
  await page.getByLabel('切换深色').click()
  await expect(page.locator('html')).toHaveClass('dark')
  const blueDark = await readVars()
  expect(blueDark.btn).toBe('#2a72b5')
  expect(blueDark.surface).toBe('#17293a')
  expect(blueDark.pageBg).toBe('#0d1824')
  await page.screenshot({ path: '.local/theme-blue-dark.png' })

  // 重新加载后主题色与深色状态都保留
  await page.reload()
  const persisted = await readVars()
  expect(persisted.palette).toBe('blue')
  expect(persisted.btn).toBe('#2a72b5')
  await expect(page.locator('html')).toHaveClass('dark')
})
