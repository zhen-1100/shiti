import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysUntil, streak, offsetDay, studyLevel } from '../src/study.ts'
import { parseBank } from '../src/importBank.ts'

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
