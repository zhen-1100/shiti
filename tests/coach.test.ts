import test from 'node:test'
import assert from 'node:assert/strict'
import { completionStream, checkReply } from '../src/stream.ts'
import { createIndex } from '../src/retrieve.ts'
import { reviewPlan } from '../src/study.ts'
import { parseBank, exportText, fingerprint } from '../src/importBank.ts'
import { formatBank } from '../src/formatBank.ts'
import { backup } from '../src/backup.ts'

test('分段 SSE、未结束输出保留与错误引文容错', () => {
  let text = ''
  const parser = completionStream((v) => (text = v))
  parser.push('data: {"choices":[{"delta":{"content":"第')
  parser.push('一步"}}]}\r\n\ndata: [DONE]\n')
  assert.equal(text, '第一步')
  assert.equal(parser.finish(), text)
  assert.equal(parser.state().finished, true)

  assert.throws(() => completionStream(() => {}).finish())

  // 缺少 [DONE] 但已收到正文时不丢内容，标记未正常结束。
  const cut = completionStream(() => {})
  cut.push('data: {"choices":[{"delta":{"content":"已生成的半段解析"}}]}\n\n')
  assert.equal(cut.finish(), '已生成的半段解析')
  assert.equal(cut.state().finished, false)

  // finish_reason 为 length 等非 stop 值时同样正常收尾，并暴露 finishReason。
  const limited = completionStream(() => {})
  limited.push('data: {"choices":[{"delta":{"content":"讲到这里"},"finish_reason":"length"}]}\n\n')
  assert.equal(limited.finish(), '讲到这里')
  assert.equal(limited.state().finished, true)
  assert.equal(limited.state().finishReason, 'length')

  // 非 JSON 心跳行不会打断解析。
  const noisy = completionStream(() => {})
  noisy.push(
    'data: ping-keepalive\n\ndata: {"choices":[{"delta":{"content":"好"}}]}\n\ndata: [DONE]\n',
  )
  assert.equal(noisy.finish(), '好')

  // 未检索引文保留原文并附提示，不再整段清空。
  const cited = checkReply('2024 年第 3 题值得注意，首段讲解保留', ['2024 年 第 4 题'], 'B')
  assert.match(cited.text, /首段讲解保留/)
  assert.match(cited.text, /未检索|未能与本机检索结果核对/)

  // 答前泄题只隐藏答案短语；答案与判分冲突才整体拦截。
  const leaked = checkReply('本题答案：B。下面分析原因', [], '')
  assert.match(leaked.text, /答前保密/)
  assert.match(leaked.text, /下面分析原因/)
  assert.match(checkReply('本题答案：AB', [], 'B').text, /冲突/)
  assert.equal(checkReply('本题答案：B', [], 'B').text, '本题答案：B')
})

test('复习按考点聚合，检索排除本题与重复题', () => {
  const pool = Array.from({ length: 60 }, (_, i) => ({
    id: 'test' + i,
    year: 2024,
    choices: ['一', '二'],
    correct: [0],
    hint: '',
    reason: '',
    stem: i < 2 ? '考题相同' : i < 5 ? '其他问题' + i : '无关' + i,
    links: [i < 5 ? '血液' : '神经'],
  }))
  const search = createIndex(pool)
  assert.deepEqual(
    search(pool[0], '同类题').map((q) => q.id),
    ['test2', 'test3', 'test4'],
  )
  assert.deepEqual(search({ ...pool[0], year: undefined }, '相似'), [])
  const plan = reviewPlan([{ name: '试题', questions: pool }], {
    test0: { attempts: 1, passes: 0, lastCorrect: false, at: 5 },
  })
  assert.equal(plan[0].name, '血液')
  assert.equal(plan[0].questions[0].id, 'test0')
})

test('判断题、多选题、去重与导出往返', () => {
  const data = formatBank('1. 判断题\n答案：正确\n2. 多选\nA. 甲 B. 乙\n答案: AB')
  const bank = parseBank(data, '测试', 'local-1')
  assert.equal(bank.questions[0].kind, '判断')
  assert.deepEqual(bank.questions[1].correct, [0, 1])
  assert.deepEqual(parseBank(bank.questions.map(exportText).join('\n\n'), '测试', 'local-1'), bank)
  assert.equal(
    fingerprint(bank.questions[1]),
    fingerprint({ ...bank.questions[1], choices: ['乙', '甲'] }),
  )
  assert.throws(() => parseBank('选项\nA. 重复\nB. 重复\n答案：B', '测试', 'local-1'))
})

test('恢复前拒绝无效记录和格式错误的题库', () => {
  const data = {
    version: 'shiti/1',
    elapsed: 0,
    results: [],
    bookmarks: [],
    notes: [],
    days: [],
    imported: [],
  }
  assert.ok(backup.safeParse(data).success)
  assert.ok(!backup.safeParse({ ...data, bookmarks: ['__proto__'] }).success)
  assert.ok(!backup.safeParse({ ...data, imported: [{ id: 'test' }] }).success)
  assert.ok(backup.safeParse({ ...data, removed: ['306-2026-1'] }).success)
})
