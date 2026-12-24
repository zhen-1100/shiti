import { test, expect } from '@playwright/test'
import { registerAndEnter, clickButton } from './helpers'
test('文字型 PDF 本机读取', async ({ page }) => {
  const stream =
    'BT /F1 12 Tf 72 720 Td (1. Pick a number) Tj 0 -24 Td (A. One) Tj 0 -24 Td (B. Two) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ]
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 6\n0000000000 65535 f \n'
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n'
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  })
  pdf += xref + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF'
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('AI 导题').click()
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: '例题.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf) })
  await expect(page.locator('textarea')).toHaveValue(/Pick a number\nA. One\nB. Two/, {
    timeout: 15000,
  })
  await clickButton(page, '预览题目')
  await expect(page.getByRole('alert')).toContainText('答案')
})
test('AI 整理须确认后才发送，答案变动时保留原文', async ({ page }) => {
  let count = 0
  await page.route('https://example.org/v1/chat/completions', async (route) => {
    count++
    await route.fulfill({
      json: { choices: [{ message: { content: '例题\nA. 甲\nB. 乙\n答案：B' } }] },
    })
  })
  await registerAndEnter(page)
  await page.getByText('刷题', { exact: true }).click()
  await page.getByText('AI 导题').click()
  await page.getByText('填入示例').click()
  await page.getByRole('button', { name: 'AI 整理', exact: true }).click()
  await page.getByLabel('接口地址').fill('https://example.org/v1')
  await page.getByLabel('API Key', { exact: true }).fill('fake')
  await page.getByText('启用', { exact: true }).click()
  await page.getByRole('button', { name: 'AI 整理', exact: true }).click()
  expect(count).toBe(0)
  await expect(page.getByRole('dialog', { name: '确认发送' })).toContainText('将调用模型')
  await page.getByRole('button', { name: '确认发送' }).click()
  await expect(page.getByRole('status')).toContainText('保留草稿')
  await expect(page.locator('textarea')).toHaveValue(/MySQL/)
  expect(count).toBe(1)
})
