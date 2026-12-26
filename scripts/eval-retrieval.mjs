import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER || undefined })
try {
  const page = await browser.newPage()
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5196/')
  const scores = await page.evaluate(async () => {
    const { examBanks } = await import('/src/papers.ts')
    const { createIndex } = await import('/src/retrieve.ts')
    // Hide all labels of the query. Never use the held-out year to build the index.
    const all = examBanks.flatMap((b) => b.questions)
    const testYear = Math.max(...all.map((q) => q.year))
    const train = all.filter((q) => q.year !== testYear)
    const labels = new Set(train.flatMap((q) => q.links ?? []))
    const test = all.filter((q) => q.year === testYear && q.links?.some((t) => labels.has(t)))
    const search = createIndex(train)
    let hit1 = 0,
      hit3 = 0,
      empty = 0
    for (const q of test) {
      const res = search({ ...q, links: [] }, '找相似题')
      const rank = res.findIndex((item) => item.links?.some((t) => q.links.includes(t)))
      if (!res.length) empty++
      if (rank === 0) hit1++
      if (rank >= 0) hit3++
    }
    return {
      testYear,
      heldOut: all.length - train.length,
      train: train.length,
      eligible: test.length,
      hit1,
      hit3,
      empty,
    }
  })
  console.log(scores)
  assert.ok(scores.eligible && scores.hit3)
} finally {
  await browser.close()
}
