import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { registerAndEnter, clickButton } from './helpers'

test('年份直达纸页答题页，提交后回到题库', async ({ page }) => {
  test.skip(!existsSync('src/local/2024.json'), '需要本机年度真题')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  const year = page.locator('.years button').filter({ hasText: '2024' })
  await year.click()
  await expect(page.locator('.caption')).toContainText('2024 年')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('.exercise')).not.toContainText('原卷')
  await page.screenshot({ path: '.local/exam5.png' })
  await page.locator('.choices button').first().click()
  await page.getByText('确认答案').click()
  await expect(page.locator('.exercise')).not.toContainText('答案出处')
  await page.locator('.back').click()
  await expect(year).toContainText('已练 1 题')
  await page.getByText('考点顺序').click()
  await expect(page.locator('summary b')).toHaveText([
    '生理学',
    '生物化学',
    '病理学',
    '内科学',
    '外科学',
    '人文精神',
  ])
  await page.screenshot({ path: '.local/topics.png' })
})

test('两道同文心电图题分别展示不同原图', async ({ page }) => {
  test.skip(!existsSync('src/local/review.json'), '需要本机资料')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('考点顺序').click()
  await page.getByLabel('搜索考点').fill('请判读下列心电图')
  await page.locator('details button').first().click()
  const img = page.getByAltText('本题附图')
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0)
  const src = await img.getAttribute('src')
  await page.getByLabel('放大题图').click()
  await page.getByLabel('关闭大图').click()
  await page.screenshot({ path: '.local/ecg5.png' })
  await page.locator('.choices button').first().click()
  await page.getByText('确认答案').click()
  await page.getByText('下一题').click()
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0)
  expect(await img.getAttribute('src')).not.toEqual(src)
})

test('图片头像编辑、资料页精简菜单、多账号切换与注销隔离', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await registerAndEnter(page, 'alice', '123456')
  await clickButton(page, '我的')
  await page.screenshot({ path: '.local/me.png', fullPage: false })
  await expect(page.getByText('消息通知')).toHaveCount(0)
  await expect(page.getByText('帮助与反馈')).toHaveCount(0)

  await page.getByRole('button', { name: '编辑资料', exact: true }).click()
  await page.getByLabel('昵称').fill('本机同学')
  await page.getByLabel('头像 2').click()
  await clickButton(page, '保存')
  await expect(page.locator('.identity h2')).toHaveText('本机同学')

  // 上传图片头像：浏览器端裁剪压缩后保存为 data URL。
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  )
  await page.getByRole('button', { name: '编辑资料', exact: true }).click()
  await page.getByLabel('选择头像图片').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: png,
  })
  await expect(page.locator('.avatar-preview img')).toBeVisible()

  // 超过旧 2MB 限制但小于 15MB 的清晰大图可以直接上传（生成 1400x1400 随机噪点 PNG，体积约 6MB）。
  const bigDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1400
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(1400, 1400)
    let seed = 20260721
    for (let i = 0; i < img.data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      img.data[i] = seed >>> 24
    }
    ctx.putImageData(img, 0, 0)
    return canvas.toDataURL('image/png')
  })
  const bigBuffer = Buffer.from(bigDataUrl.split(',')[1], 'base64')
  expect(bigBuffer.byteLength).toBeGreaterThan(2 * 1024 * 1024)
  expect(bigBuffer.byteLength).toBeLessThan(15 * 1024 * 1024)
  await page.getByLabel('选择头像图片').setInputFiles({
    name: 'big-photo.png',
    mimeType: 'image/png',
    buffer: bigBuffer,
  })
  await expect(page.locator('.avatar-tip')).toContainText('小于 15 MB')
  await expect(page.locator('.profile-form [role="alert"]')).toHaveCount(0)
  await expect(page.locator('.avatar-preview img')).toHaveAttribute('src', /^data:image\/jpeg/)

  // 达到 15MB（含）及以上则拒绝并提示，保留此前预览。
  await page.getByLabel('选择头像图片').setInputFiles({
    name: 'fifteen-mb.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(15 * 1024 * 1024),
  })
  await expect(page.locator('.profile-form [role="alert"]')).toContainText('小于 15 MB')
  await expect(page.locator('.avatar-preview img')).toHaveAttribute('src', /^data:image\/jpeg/)

  await clickButton(page, '保存')
  await expect(page.locator('.identity-avatar img')).toBeVisible()
  await page.screenshot({ path: '.local/me-avatar.png' })

  await clickButton(page, 'AI 导题')
  await expect(page.getByText('粘贴题目')).toBeVisible()
  await clickButton(page, '我的')

  // 使用帮助弹窗内容完整且 320px 无横向溢出。
  await clickButton(page, '使用帮助')
  await expect(page.getByRole('dialog')).toContainText('练习、模考和背题有什么区别')
  await page.screenshot({ path: '.local/help.png' })
  await page.getByLabel('关闭', { exact: true }).click()

  // 退出登录回到登录页，旧密码校验失败时给出提示。
  await clickButton(page, '退出登录')
  await clickButton(page, '确认退出')
  await expect(page.getByLabel('账号', { exact: true })).toBeVisible()
  await expect(page.locator('nav.tab-bar')).toHaveCount(0)
  await page.getByLabel('账号', { exact: true }).fill('alice')
  await page.getByLabel('密码', { exact: true }).fill('wrong-password')
  await clickButton(page, '登录')
  await expect(page.getByRole('alert')).toContainText('账号或密码错误')

  // 注册第二个账号从零开始，不继承第一个账号的昵称与记录。
  await page.getByRole('button', { name: /去注册/ }).click()
  await page.getByLabel('账号', { exact: true }).fill('bob')
  await page.getByLabel('密码', { exact: true }).fill('123456')
  await page.getByLabel('确认密码', { exact: true }).fill('123456')
  await clickButton(page, '注册并进入拾题')
  await expect(page.getByText('立即开始')).toBeVisible()
  await clickButton(page, '我的')
  await expect(page.locator('.identity h2')).toHaveText('bob')

  // 注销 Bob 需要输入登录账号，注销后 Alice 仍然存在。
  await clickButton(page, '注销账号')
  await expect(page.getByText('永久注销本机账号')).toBeDisabled()
  await page.getByLabel('确认注销账号名').fill('bob')
  await clickButton(page, '永久注销本机账号')
  await expect(page.getByLabel('账号', { exact: true })).toBeVisible()

  await page.getByLabel('账号', { exact: true }).fill('alice')
  await page.getByLabel('密码', { exact: true }).fill('123456')
  await clickButton(page, '登录')
  await expect(page.getByText('立即开始')).toBeVisible()
  await clickButton(page, '我的')
  await expect(page.locator('.identity h2')).toHaveText('本机同学')

  await page.setViewportSize({ width: 320, height: 680 })
  await page.screenshot({ path: '.local/me-320.png' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('按年度题号定位 2023 第 97 题，病例与选项完整，选 D 正确', async ({ page }) => {
  test.skip(!existsSync('src/local/review.json'), '需要本机资料')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('考点顺序').click()
  await page.getByLabel('搜索考点').fill('2023-97')
  await page.locator('details button').first().click()
  await expect(page.locator('.caption')).toContainText('2023 年 第 97 题')
  await expect(page.locator('.caption')).toContainText('A型单选')
  await expect(page.locator('.exercise h1')).toContainText('饮酒后')
  await expect(page.locator('.exercise h1')).toContainText('治疗措施')
  const choice = page.locator('.choices button').nth(3)
  await expect(choice).toContainText('吗啡')
  await choice.click()
  await page.getByText('确认答案').click()
  await expect(page.locator('.detail')).toContainText('答对了')
})

test('历史真题按母本答案计分，提交后显示解析', async ({ page }) => {
  test.skip(!existsSync('src/local/review.json'), '需要本机资料')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('考点顺序').click()
  await page.getByLabel('搜索考点').fill('1994-6')
  await page.locator('details button').first().click()
  await expect(page.locator('.caption')).toContainText('1994 年 第 6 题')
  await expect(page.locator('.caption')).toContainText('A型单选')
  await expect(page.getByText(/按 1994 年试题计分/)).toHaveCount(0)
  const option = page.locator('.choices button').nth(3)
  await expect(option).toContainText('10')
  await option.click()
  await page.getByText('确认答案').click()
  await expect(page.locator('.detail')).toContainText('答对了')
})

test('答题页显示题型标签，A/B/X 三种题型分别正确', async ({ page }) => {
  test.skip(!existsSync('src/local/2024.json'), '需要本机年度真题')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('考点顺序').click()
  for (const [id, label] of [
    ['2024-1', 'A型单选'],
    ['2024-116', 'B型共用'],
    ['2024-136', 'X型多选'],
  ] as const) {
    await page.getByLabel('搜索考点').fill(id)
    await page.locator('details button').first().click()
    await expect(page.locator('.caption')).toContainText(label)
    await page.locator('.back').click()
    await page.getByText('考点顺序').click()
  }
})

test('年份入口整卷交卷后显示总分/300分，其他入口与更早年份不显示', async ({ page }) => {
  test.skip(!existsSync('src/local/2024.json'), '需要本机年度真题')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()

  // 年份入口进入 2024 年整卷，模考交卷：答对第 1、2 题（各 1.5 分），第 3 题答错。
  await page.locator('.years button').filter({ hasText: '2024' }).click()
  await page.locator('.grading-bar').getByRole('button', { name: '模考', exact: true }).click()
  await page.locator('.choices button').nth(2).click()
  await clickButton(page, '下一题')
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '下一题')
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '答题卡')
  await page.locator('.paper-dialog').getByRole('button', { name: '交卷', exact: true }).click()
  await clickButton(page, '确认交卷')

  const rate = page.locator('.result-rate')
  await expect(rate).toBeVisible()
  await expect(rate.locator('.score-total')).toHaveText('3')
  await expect(rate).toContainText('/300分')
  // 总分与百分比数字同号同尺寸，/300分 与 % 同尺寸。
  const sizes = await rate.evaluate((el) => {
    const strongs = [...el.querySelectorAll('strong')].map((n) => getComputedStyle(n).fontSize)
    const spans = [...el.querySelectorAll('span')].map((n) => getComputedStyle(n).fontSize)
    return { strongs, spans }
  })
  expect(new Set(sizes.strongs).size).toBe(1)
  expect(new Set(sizes.spans).size).toBe(1)
  // 正确率在左、总分贴右，中间为自然留白。
  const pos = await rate.evaluate((el) => {
    const box = el.getBoundingClientRect()
    const left = el.querySelector('.rate-group')!.getBoundingClientRect()
    const right = el.querySelector('.score-group')!.getBoundingClientRect()
    return {
      leftGap: left.left - box.left,
      rightGap: box.right - right.right,
      middleGap: right.left - left.right,
    }
  })
  expect(pos.leftGap).toBeLessThan(2)
  expect(pos.rightGap).toBeLessThan(2)
  expect(pos.middleGap).toBeGreaterThan(40)
  await page.screenshot({ path: '.local/annual-score.png' })

  // 考点顺序进入真题不显示总分。
  await clickButton(page, '返回题库')
  await page.getByText('考点顺序').click()
  await page.getByLabel('搜索考点').fill('2024-1')
  await page.locator('details button').first().click()
  await page.locator('.grading-bar').getByRole('button', { name: '模考', exact: true }).click()
  await page.locator('.choices button').nth(2).click()
  await clickButton(page, '答题卡')
  await page.locator('.paper-dialog').getByRole('button', { name: '交卷', exact: true }).click()
  await clickButton(page, '确认交卷')
  await expect(page.locator('.result-rate')).toBeVisible()
  await expect(page.locator('.result-rate .score-total')).toHaveCount(0)

  // 2016 年及以前的卷子不显示总分。
  await clickButton(page, '返回题库')
  await page.getByText('历年真题', { exact: true }).click()
  await page.locator('.years button').filter({ hasText: '2016' }).click()
  await page.locator('.grading-bar').getByRole('button', { name: '模考', exact: true }).click()
  await page.locator('.choices button').first().click()
  await clickButton(page, '答题卡')
  await page.locator('.paper-dialog').getByRole('button', { name: '交卷', exact: true }).click()
  await clickButton(page, '确认交卷')
  await expect(page.locator('.result-rate')).toBeVisible()
  await expect(page.locator('.result-rate .score-total')).toHaveCount(0)
})

test('成绩报告三位数总分与正确率保持同一行，窄屏不溢出', async ({ page }) => {
  test.skip(!existsSync('src/local/2024.json'), '需要本机年度真题')
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.locator('.years button').filter({ hasText: '2024' }).click()
  await page.locator('.grading-bar').getByRole('button', { name: '模考', exact: true }).click()
  await page.locator('.choices button').nth(2).click()
  await clickButton(page, '答题卡')
  await page.locator('.paper-dialog').getByRole('button', { name: '交卷', exact: true }).click()
  await clickButton(page, '确认交卷')
  await expect(page.locator('.result-rate')).toBeVisible()

  // 用最宽的组合（100% 正确率 + 272.5 分）检查是否换行或溢出。
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 780 })
    const layout = await page.evaluate(() => {
      const rate = document.querySelector('.result-rate')!
      rate.querySelector('.rate-group strong')!.textContent = '100'
      rate.querySelector('.score-total')!.textContent = '272.5'
      const box = rate.getBoundingClientRect()
      const left = rate.querySelector('.rate-group')!.getBoundingClientRect()
      const right = rate.querySelector('.score-group')!.getBoundingClientRect()
      return {
        leftTop: left.top,
        rightTop: right.top,
        leftGap: left.left - box.left,
        rightGap: box.right - right.right,
        middleGap: right.left - left.right,
        strongs: [...rate.querySelectorAll('strong')].map((n) => getComputedStyle(n).fontSize),
        spans: [...rate.querySelectorAll('span')].map((n) => getComputedStyle(n).fontSize),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
    expect(Math.abs(layout.rightTop - layout.leftTop)).toBeLessThan(1)
    expect(layout.leftGap).toBeLessThan(2)
    expect(layout.rightGap).toBeLessThan(2)
    expect(layout.middleGap).toBeGreaterThan(0)
    expect(new Set(layout.strongs).size).toBe(1)
    expect(new Set(layout.spans).size).toBe(1)
    expect(layout.overflow).toBeLessThanOrEqual(0)
  }
})
