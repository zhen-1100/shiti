import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER || undefined })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 120)))
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:5196/')
  await p.locator('nav').waitFor({ timeout: 20000 })
  const rows = JSON.parse(fs.readFileSync('.local/audit/rows.json', 'utf8'))
  const check = await p.evaluate(async () => {
    const { examBanks, subjects } = await import('/src/papers.ts')
    const { grade } = await import('/src/quiz.ts')
    const qs = examBanks.flatMap((b) => b.questions)
    const images = await Promise.all(
      qs
        .filter((q) => q.figure)
        .map(async (q) => {
          let img = new Image()
          img.src = q.figure
          await img.decode()
          return [q.id, img.naturalWidth]
        }),
    )
    return {
      images,
      questions: qs.map((q) => [
        q.id,
        q.stem,
        q.choices,
        q.correct,
        grade(q, q.correct),
        !!q.guide,
        q.context,
        q.examNote,
      ]),
      topics: subjects.flatMap((s) => s.chapters.flatMap((c) => c.list.map((q) => q.id))),
    }
  })
  console.log(check.questions.length, check.images, new Set(check.topics).size)
  const seen = new Set()
  for (const [id, stem, choices, correct, ok, guide, ctx] of check.questions) {
    const r = rows[id],
      q = r.final ?? (r.decision === '年度版' ? r.pdf : r.word)
    assert.ok(!seen.has(id) && ok && r.decision !== '暂停' && (!r.hidden || !guide), id)
    seen.add(id)
    assert.deepEqual(
      [stem, choices, correct, ctx ?? ''],
      [q.stem, q.choices, q.correct, q.context ?? ''],
      id,
    )
  }
  assert.equal(seen.size, Object.values(rows).filter((r) => r.decision !== '暂停').length)
  assert.equal(check.images.length, 9)
  for (const [n, key] of Object.entries({
    42: 'A',
    45: 'C',
    109: 'A',
    136: 'ABCD',
    142: 'ABD',
    155: 'AC',
    158: 'ACD',
    163: 'ABCD',
  })) {
    const id = '306-2025-' + n
    assert.equal(rows[id].decision, '年度版', id)
    assert.equal(rows[id].hidden, true, id)
    assert.equal(rows[id].pdf.correct.map((i) => 'ABCDE'[i]).join(''), key, id)
  }
  const marked = check.questions.filter((q) => q[7])
  assert.equal(marked.length, 15 + 106 + 8 + 4)
  const early = Object.values(rows).filter((r) => r.early)
  assert.equal(early.length, 924)
  assert.equal(early.filter((r) => r.category === '答案标记不同').length, 106)
  assert.equal(early.filter((r) => r.category === '公开试题改判').length, 8)
  assert.ok(early.every((r) => r.early.annual && r.urls.length))
  assert.equal(Object.values(rows).filter((r) => r.diffReview).length, 311)
  assert.equal(seen.size, 6356)
  assert.ok(!seen.has('306-1991-41'))
  assert.ok(!seen.has('306-1991-137') && seen.has('306-1992-137'))
  assert.equal(rows['306-1989-67'].early.number, 12)
  assert.ok(check.questions.find((q) => q[0] === '306-1991-8')[1].includes('错误'))
  assert.ok(marked.every((q) => !q[5] && q[7].includes('计分')))
  assert.equal(Object.values(rows).filter((r) => r.check).length, 2661)
  const choicesFor = (id) => check.questions.find((q) => q[0] === '306-' + id)[2]
  for (const [a, b] of [
    ['2007-117', '2007-118'],
    ['2009-137', '2009-138'],
    ['2016-137', '2016-138'],
  ])
    assert.deepEqual(choicesFor(a), choicesFor(b))
  assert.equal(choicesFor('2016-137')[0], '纤维素性炎症')
  assert.deepEqual(choicesFor('1994-6'), ['2', '4', '8', '12', '16'])
  assert.deepEqual(choicesFor('1994-115'), choicesFor('1994-116'))
  assert.equal(choicesFor('2004-81')[3], '钼靶摄片')
  assert.equal(rows['306-2026-135'].decision, '分层版')
  assert.ok(check.questions.find((q) => q[0] === '306-2002-63')[1].includes('错误的是'))
  assert.deepEqual(new Set(check.topics), seen)
  const q97 = check.questions.find((q) => q[0] === '306-2023-97')
  assert.ok(q97[1].includes('治疗措施') && q97[6].includes('饮酒后') && q97[2][3].includes('吗啡'))
  assert.ok(!check.questions.some((q) => q[0] === '306-2023-97' && q[1].includes('诊断')))
  for (const [id, key] of [
    ['306-1988-93', 'B'],
    ['306-1989-153', 'AC'],
    ['306-1990-107', 'A'],
    ['306-1990-141', 'ABC'],
    ['306-1991-8', 'D'],
    ['306-1992-71', 'E'],
    ['306-1993-30', 'A'],
    ['306-1993-112', 'B'],
    ['306-1999-151', 'ABC'],
    ['306-2000-112', 'E'],
    ['306-2002-139', 'ABC'],
    ['306-2015-154', 'AD'],
    ['306-2021-159', 'ACD'],
    ['306-2023-97', 'D'],
    ['306-2026-135', 'B'],
    ['306-2024-163', 'ABCD'],
    ['306-2026-156', 'ABC'],
    ['306-2007-29', 'C'],
    ['306-2010-30', 'D'],
  ]) {
    const row = check.questions.find((q) => q[0] === id)
    assert.equal(row[3].map((i) => 'ABCDE'[i]).join(''), key, id)
  }
  await p.goto(pathToFileURL('private/拾题-题目核对清单.html').href)
  await p.getByLabel('搜索').fill('2023-97')
  assert.match(await p.locator('article h2').innerText(), /年度版 · D/)
  await p.getByLabel('搜索').fill('2026-156')
  console.log(await p.locator('article h2').allTextContents())
  assert.ok((await p.locator('article h2').innerText()).includes('ABC'))
  await p.getByLabel('搜索').fill('2024-163')
  assert.ok((await p.locator('article h2').innerText()).includes('ABCD'))
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
  await p.getByLabel('筛选').selectOption('历史判分')
  await p.getByLabel('搜索').fill('2000-112')
  assert.match(await p.locator('article h2').innerText(), /年度版 · E/)
  assert.match(await p.locator('article a').first().getAttribute('href'), /med66/)
  await p.getByLabel('筛选').selectOption('本轮复核')
  await p.getByLabel('搜索').fill('')
  await p.getByText('2661 题', { exact: true }).waitFor()
  await p.getByLabel('搜索').fill('1994-6')
  const src = await p.locator('article small a').first().getAttribute('href')
  assert.ok(
    await p.evaluate(async (url) => {
      const img = new Image()
      img.src = url
      await img.decode()
      return img.naturalWidth > 800
    }, src),
  )
  await p.getByLabel('搜索').fill('')
  for (const [tag, count] of [
    ['311 题复核', 311],
    ['早年公开核对', 924],
    ['暂停', 2],
    ['公开试题改判', 8],
  ]) {
    await p.getByLabel('筛选').selectOption(tag)
    assert.equal(await p.locator('nav span').textContent(), count + ' 题')
  }
  await p.getByLabel('搜索').fill('1991-8')
  assert.match(await p.locator('article h2').innerText(), /复核版 · D/)
  console.log('PASSED')
} finally {
  await browser.close()
}
