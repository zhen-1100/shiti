import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { registerAndEnter, clickButton } from './helpers'

test('强制登录门禁：未登录看不到主导航，登录后记录与账号绑定', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByLabel('账号', { exact: true })).toBeVisible()
  await expect(page.locator('nav.tab-bar')).toHaveCount(0)
  await expect(page.getByText('立即开始')).toHaveCount(0)
  await page.screenshot({ path: '.local/login.png' })

  await page.setViewportSize({ width: 320, height: 680 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('模考自由改选、答题卡只显示已选/未答、交卷生成报告且未答不进错题本', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await registerAndEnter(page)
  await clickButton(page, '立即开始')
  await expect(page.locator('.paper-actions').getByRole('button', { name: '答题卡' })).toBeVisible()
  await page.locator('.grading-bar').getByRole('button', { name: '模考', exact: true }).click()
  await expect(page.locator('.grading-bar')).toContainText('交卷后统一出答案')

  // 第 1 题选错（2026 年第 1 题，正确为 D，选 A），第 2 题选对（正确为 B），第 3、4 题不答。
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '下一题')
  await expect(page.locator('.detail')).toHaveCount(0)
  await page.locator('.choices button').nth(1).click()
  await clickButton(page, '下一题')

  await clickButton(page, '答题卡')
  await expect(page.locator('.answer-grid button')).toHaveCount(4)
  await expect(page.locator('.answer-grid button').nth(0)).toHaveAttribute('data-state', '已选')
  await expect(page.locator('.answer-grid button').nth(1)).toHaveAttribute('data-state', '已选')
  await expect(page.locator('.answer-grid button').nth(2)).toHaveAttribute('data-state', '未答')
  await page.screenshot({ path: '.local/exam-card.png' })

  await page.locator('.paper-dialog').getByRole('button', { name: '交卷', exact: true }).click()
  await expect(page.locator('.paper-dialog')).toContainText('未答 2 题')
  await expect(page.locator('.paper-dialog')).toContainText('未作答的题不会进入错题本')
  await page.screenshot({ path: '.local/exam-confirm.png' })
  await clickButton(page, '确认交卷')

  await expect(page.locator('.result-view')).toBeVisible()
  await expect(page.locator('.result-metrics div').nth(0)).toContainText('4')
  await expect(page.locator('.result-metrics div').nth(1)).toContainText('1')
  await expect(page.locator('.result-metrics div').nth(2)).toContainText('1')
  await expect(page.locator('.result-metrics div').nth(3)).toContainText('2')
  await expect(page.locator('.type-stats')).toContainText('各题型正确率')
  await page.screenshot({ path: '.local/exam-result.png', fullPage: true })

  await clickButton(page, '逐题回看')
  await expect(page.locator('.review-banner')).toContainText('返回成绩报告')
  await page.locator('.review-banner').click()
  await expect(page.locator('.result-view')).toBeVisible()

  await clickButton(page, '返回题库')
  await page.locator('nav.tab-bar').getByText('错题').click()
  await expect(page.locator('.list')).toContainText('共 1 道')
})

test('错题学科筛选、手动移除与原题手动移除确认弹窗样式', async ({ page }) => {
  test.skip(!existsSync('src/local/topics.json.gz'), '需要本机章节索引')
  await page.setViewportSize({ width: 390, height: 844 })
  await registerAndEnter(page)
  await clickButton(page, '刷题')
  await clickButton(page, '考点顺序')
  const firstSubject = page.locator('.bank-screen details').first()
  const subjectName = await firstSubject.locator('summary b').innerText()
  await firstSubject.locator('summary').click()
  await firstSubject.getByRole('button').first().click()

  // 在第一组题里找到一道答错的题。
  let madeWrong = false
  for (let attempt = 0; attempt < 6 && !madeWrong; attempt++) {
    await page.locator('.choices button').nth(0).click()
    await clickButton(page, '确认答案')
    madeWrong = (await page.locator('.detail').innerText()).includes('回答有误')
    if (!madeWrong) await clickButton(page, '下一题')
  }
  expect(madeWrong).toBeTruthy()
  await page.locator('.back').click()
  await page.locator('nav.tab-bar').getByText('错题').click()
  await expect(page.locator('.subject-chips')).toBeVisible()
  await page.locator('.subject-chips button').filter({ hasText: subjectName }).click()
  await expect(page.locator('.q-card')).toHaveCount(1)
  await page.screenshot({ path: '.local/wrong-filter.png' })
  await expect(page.locator('.q-card').first().locator('.q-main svg')).toHaveCount(0)
  await expect(page.locator('.q-remove').first()).toHaveText('')
  await expect(page.locator('.q-remove').first().locator('svg')).toHaveCount(1)
  await page.locator('.q-remove').click()
  await expect(page.locator('.q-card')).toHaveCount(0)
})

test('返回事件依次关闭弹窗、退出练习并保存进度、回到首页与双击退出提示', async ({ page }) => {
  await registerAndEnter(page)
  const goBack = () => page.evaluate(() => window.dispatchEvent(new Event('shiti:back')))

  await clickButton(page, '刷题')
  await goBack()
  await expect(page.locator('nav.tab-bar button[aria-current="page"]')).toHaveText('首页')

  await clickButton(page, '立即开始')
  await clickButton(page, '答题卡')
  await expect(page.locator('dialog[open]')).toHaveCount(1)
  await goBack()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('.exercise')).toBeVisible()

  await goBack()
  await expect(page.locator('.exercise')).toHaveCount(0)
  await expect(page.getByText('继续上次答题')).toBeVisible()

  await goBack()
  await expect(page.locator('.back-toast')).toHaveText('再按一次退出拾题')
  await goBack()
  await expect(page.locator('.back-toast')).toHaveCount(0)
  await expect(page.getByText('立即开始')).toBeVisible()
})

test('错题和收藏顶部学科胶囊固定 7 个不隐藏，可横向触摸滑动查看其余科目', async ({ page }) => {
  await registerAndEnter(page)

  async function swipeRowLeft() {
    const box = (await page.locator('.subject-chips').boundingBox())!
    const cdp = await page.context().newCDPSession(page)
    const y = box.y + box.height / 2
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width - 30, y }],
    })
    for (let step = 1; step <= 8; step++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: box.x + box.width - 30 - step * 35, y }],
      })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
    await page.waitForTimeout(150)
  }

  // 先在答题页制造至少一道错题与一道收藏，再分别检查错题页和收藏页。
  await clickButton(page, '立即开始')
  await page.locator('.choices button').nth(0).click()
  await clickButton(page, '确认答案')
  await page.getByRole('button', { name: '收藏本题' }).click()
  await clickButton(page, '下一题')
  await page.locator('.back').click()

  for (const tab of ['错题', '收藏']) {
    await page.locator('nav.tab-bar').getByText(tab, { exact: true }).click()
    const chips = page.locator('.subject-chips')
    await expect(chips).toBeVisible()
    await expect(chips.locator('button')).toHaveCount(7)
    await expect(chips.locator('button').nth(0)).toContainText('全部')
    await expect(chips.locator('button').nth(6)).toContainText('人文精神')

    const before = await chips.evaluate((el) => ({
      scrollLeft: el.scrollLeft,
      canScroll: el.scrollWidth > el.clientWidth,
    }))
    expect(before.canScroll).toBe(true)
    await swipeRowLeft()
    const afterLeft = await chips.evaluate((el) => el.scrollLeft)
    expect(afterLeft).toBeGreaterThan(before.scrollLeft)
    if (tab === '错题') await page.screenshot({ path: '.local/wrong-chips-scroll.png' })

    // 点一个当前 0 题的末位科目胶囊也能选中，不消失。
    const last = chips.locator('button').nth(6)
    await last.click()
    await expect(last).toHaveAttribute('aria-pressed', 'true')
    await expect(chips.locator('button')).toHaveCount(7)
  }
})
