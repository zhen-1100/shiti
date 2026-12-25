import test from 'node:test'
import assert from 'node:assert/strict'
import { chapterIndex } from '../src/topics.ts'
import { sampleQuestions } from './fixture.ts'
test('跨章节共用年度题，同一章不重复，学科总数去重', () => {
  const q = sampleQuestions[0]
  const [first] = chapterIndex(new Map([[q.id, q]]), [
    { subject: '生理学', name: '第一章', ids: [q.id, q.id, 'missing'] },
    { subject: '生理学', name: '第二章', ids: [q.id] },
  ])
  assert.equal(first.count, 1)
  assert.equal(first.chapters[0].list.length, 1)
  assert.equal(first.chapters[0].list[0], q)
  assert.equal(first.chapters[1].list[0], q)
})
