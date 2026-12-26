import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import type { Bank } from '../src/bank.ts'

test('公开题库覆盖 1988–2026 年，6,416 道题的编号唯一且年份匹配', () => {
  const file = new URL('../src/local/1994-2026.json.gz', import.meta.url)
  const banks: Bank[] = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'))
  const years = Array.from({ length: 39 }, (_, i) => 1988 + i)
  assert.deepEqual(banks.map((bank) => bank.id).sort(), years.map((year) => 'exam-' + year))

  const ids = new Set<string>()
  for (const bank of banks) {
    assert.ok(bank.questions.length > 0, bank.id)
    for (const q of bank.questions) {
      assert.equal(bank.id, 'exam-' + q.year)
      assert.ok(q.id && !ids.has(q.id), '编号缺失或重复 ' + q.id)
      ids.add(q.id)
    }
  }
  assert.equal(ids.size, 6416)
})
