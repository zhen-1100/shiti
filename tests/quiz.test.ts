import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grade, record } from '../src/quiz.ts'
import { banks } from '../src/banks.ts'

const questions = banks.flatMap((bank) => bank.questions)
test('每道样题都有独立编号、有效选项与解析', () => {
  assert.equal(questions.length, new Set(questions.map((q) => q.id)).size)
  for (const q of questions) {
    assert.ok(q.correct.every((i) => q.choices[i]))
    assert.ok(q.reason)
    assert.ok(grade(q, q.correct))
    assert.equal(grade(q, []), false)
  }
})
test('多选顺序不影响判分，漏选、多选、重复选都不通过', () => {
  const q = questions.find((q) => q.correct.length > 1)!
  assert.ok(grade(q, [2, 0]))
  for (const picks of [[0], [0, 1, 2], [0, 0], [0, 2, 2]]) assert.equal(grade(q, picks), false)
})
test('重新答对后移出待复习，历史错误保留', () => {
  const first = record(questions[0], [0])
  assert.equal(first.lastCorrect, false)
  const second = record(questions[0], [1], first)
  assert.equal(second.lastCorrect, true)
  assert.equal(second.attempts, 2)
  assert.equal(second.passes, 1)
})
