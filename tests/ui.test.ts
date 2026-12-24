import test from 'node:test'
import assert from 'node:assert/strict'
import { renderMarkdown } from '../src/tutor/markdown.ts'
import { createBackHandler, type BackDeps } from '../src/navigation/back.ts'
import { buildReport, wrongOnDay } from '../src/study.ts'
import { questionTypeLabel } from '../src/quiz.ts'
import { questionSubject } from '../src/topics.ts'

test('Markdown 渲染常用排版且严格防 XSS', () => {
  const html = renderMarkdown(
    '## 考点讲解\n这是 **重点** 和 `code`。\n- 第一项\n- 第二项\n\n> 引用提示\n```\nline 1\nline 2\n```',
  )
  assert.match(html, /<h3>考点讲解<\/h3>/)
  assert.match(html, /<strong>重点<\/strong>/)
  assert.match(html, /<code>code<\/code>/)
  assert.match(html, /<ul><li>第一项<\/li><li>第二项<\/li><\/ul>/)
  assert.match(html, /<blockquote>引用提示<\/blockquote>/)
  assert.match(html, /<pre><code>line 1\nline 2<\/code><\/pre>/)

  const evil = renderMarkdown('<script>alert(1)</script><img src=x onerror=alert(2)> **安全**')
  assert.ok(!evil.includes('<script'), '不得输出 script 标签')
  assert.ok(!evil.includes('<img'), '不得输出 img 标签')
  assert.ok(evil.includes('&lt;script&gt;'))
  assert.ok(evil.includes('<strong>安全</strong>'))
})

function backFixture() {
  const log: string[] = []
  let time = 10_000
  const state = { dialog: false, practice: false, review: false, tab: '我的' }
  const deps: BackDeps = {
    closeTopDialog: () => {
      if (!state.dialog) return false
      state.dialog = false
      log.push('close-dialog')
      return true
    },
    inPractice: () => state.practice,
    inReview: () => state.review,
    currentTab: () => state.tab,
    leavePractice: () => {
      state.practice = false
      state.review = false
      log.push('leave-practice')
    },
    showReport: () => {
      state.review = false
      log.push('show-report')
    },
    goHome: () => {
      state.tab = '首页'
      log.push('go-home')
    },
    showToast: (msg) => log.push('toast:' + msg),
    minimizeApp: () => log.push('minimize'),
    now: () => time,
  }
  return { handler: createBackHandler(deps), state, log, tick: (ms: number) => (time += ms) }
}

test('安卓返回优先级：弹窗 > 回顾/练习 > 非首页 tab > 双击最小化', () => {
  const { handler, state, log, tick } = backFixture()
  state.dialog = true
  state.practice = true
  assert.equal(handler.handleBack(), 'close-dialog')

  state.review = true
  assert.equal(handler.handleBack(), 'show-report')
  assert.equal(handler.handleBack(), 'leave-practice')

  assert.equal(handler.handleBack(), 'go-home')
  state.tab = '首页'
  assert.equal(handler.handleBack(), 'confirm-exit')
  tick(2500)
  assert.equal(handler.handleBack(), 'confirm-exit', '超过 2 秒需重新计数')
  tick(500)
  assert.equal(handler.handleBack(), 'exit-app')
  assert.equal(handler.handleBack(), 'confirm-exit')
  assert.equal(log.at(-2), 'minimize')
  assert.equal(log.at(-1), 'toast:再按一次退出拾题')
})

test('成绩报告区分答错与未答，未答不进重做错题列表', () => {
  const q1 = {
    id: 'a',
    stem: '单选',
    choices: ['甲', '乙'],
    correct: [1],
    hint: '',
    reason: '',
    links: ['内科学 / 呼吸系统'],
  }
  const q2 = { ...q1, id: 'b', stem: '多选', choices: ['一', '二', '三'], correct: [0, 1] }
  const q3 = { ...q1, id: 'c', stem: '判断' }
  const report = buildReport(
    [
      { q: q1, picks: [0], result: false },
      { q: q2, picks: [0, 1], result: true },
      { q: q3, picks: [], result: null },
    ],
    125,
  )
  assert.equal(report.total, 3)
  assert.equal(report.correct, 1)
  assert.equal(report.wrong, 1)
  assert.equal(report.unanswered, 1)
  assert.equal(report.rate, 33)
  assert.deepEqual(
    report.wrongQuestions.map((q) => q.id),
    ['a'],
  )
  assert.equal(report.types.length, 2)
  assert.equal(questionTypeLabel(q2), 'X型多选')
  assert.equal(questionSubject(q1), '内科学')
  assert.equal(questionSubject({ ...q2, links: undefined }), '')

  const ts = Date.parse('2026-12-23T15:00:00')
  const yesterdayKey = new Date(ts)
  const list = [q1, q2]
  assert.deepEqual(
    wrongOnDay(
      list,
      {
        a: { attempts: 1, passes: 0, lastCorrect: false, at: ts },
        b: { attempts: 1, passes: 1, lastCorrect: true, at: ts },
      },
      `${yesterdayKey.getFullYear()}-${String(yesterdayKey.getMonth() + 1).padStart(2, '0')}-${String(yesterdayKey.getDate()).padStart(2, '0')}`,
    ).map((q) => q.id),
    ['a'],
  )
})
