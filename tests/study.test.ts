import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  daysUntil,
  streak,
  offsetDay,
  studyLevel,
  annualPoint,
  annualScore,
  buildReport,
  ANNUAL_SCORE_FULL,
} from '../src/study.ts'
import { parseBank } from '../src/importBank.ts'
import type { Question } from '../src/quiz.ts'

test('日历热力图按 100/200 题划分少中多', () => {
  assert.equal(studyLevel(0), 0)
  assert.equal(studyLevel(1), 1)
  assert.equal(studyLevel(99), 1)
  assert.equal(studyLevel(100), 2)
  assert.equal(studyLevel(199), 2)
  assert.equal(studyLevel(200), 3)
  assert.equal(studyLevel(350), 3)
})
test('倒计时、跨年、闰日计算', () => {
  assert.equal(daysUntil('2027-01-01', '2027-01-01'), 0)
  assert.equal(daysUntil('2028-02-28', '2028-03-01'), 2)
  assert.equal(offsetDay('2027-01-01', -1), '2026-12-31')
})
test('今天还未练习时保留到昨天为止的连续天数', () => {
  const history = { '2026-12-31': ['a'], '2026-12-30': ['b'], '2026-12-28': ['a'] }
  assert.equal(streak('2027-01-01', history), 2)
  assert.equal(streak('2027-01-02', history), 0)
})
test('多题导入，校验答案和选项', () => {
  const sample = '题干\nA. 选项一\nB. 选项二\n答案：'
  const result = parseBank(sample + 'BA\n解析：理由\n\n' + sample + 'A', '示例', 'local')
  assert.equal(result.questions.length, 2)
  assert.deepEqual(result.questions[0].correct, [1, 0])
  for (const bad of ['', 'C', 'AA', '猜测'])
    assert.throws(() => parseBank(sample + bad, '示例', 'local'))
})

function numbered(number: number, result: boolean | null): { q: Question; picks: number[]; result: boolean | null } {
  return {
    q: {
      id: '306-2024-' + number,
      year: 2024,
      number,
      stem: '第 ' + number + ' 题',
      choices: ['甲', '乙'],
      correct: [0],
      reason: '解析',
      hint: '提示',
    },
    picks: result === null ? [] : [0],
    result,
  }
}

test('2017 年后真题按题号区间计分，1–40 与 116–135 每题 1.5 分，其余每题 2 分', () => {
  assert.equal(annualPoint(1), 1.5)
  assert.equal(annualPoint(40), 1.5)
  assert.equal(annualPoint(41), 2)
  assert.equal(annualPoint(115), 2)
  assert.equal(annualPoint(116), 1.5)
  assert.equal(annualPoint(135), 1.5)
  assert.equal(annualPoint(136), 2)
  assert.equal(annualPoint(165), 2)
  // 区间外与缺题号不计分。
  assert.equal(annualPoint(0), 0)
  assert.equal(annualPoint(166), 0)
  assert.equal(annualPoint(undefined), 0)
})

test('整卷 165 题全对正好 300 分', () => {
  const all = Array.from({ length: 165 }, (_, i) => numbered(i + 1, true))
  assert.equal(annualScore(all), ANNUAL_SCORE_FULL)
  assert.equal(ANNUAL_SCORE_FULL, 300)
})

test('总分只累加答对的题，答错与未答不计分', () => {
  const items = [
    numbered(1, true), // 1.5
    numbered(2, false), // 0
    numbered(3, null), // 0
    numbered(50, true), // 2
    numbered(120, true), // 1.5
  ]
  assert.equal(annualScore(items), 5)
})

test('只有 2017 年及以后的整卷才带总分，更早的卷子不带', () => {
  const items = [numbered(1, true), numbered(50, true)]
  assert.equal(buildReport(items, 60, 0, 2024).annualScore, 3.5)
  assert.equal(buildReport(items, 60, 0, 2017).annualScore, 3.5)
  assert.equal(buildReport(items, 60, 0, 2016).annualScore, undefined)
  // 非年份入口（考点、错题、自定义题库）不带总分。
  assert.equal(buildReport(items, 60, 0).annualScore, undefined)
  assert.equal(buildReport(items, 60).annualScore, undefined)
})
