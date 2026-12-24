import type { Bank } from './banks'
import type { Question } from './quiz'
import { formatBank } from './formatBank.ts'

const LETTERS = 'ABCDEFG'
const POSITIVE = new Set(['正确', '对'])
const NEGATIVE = new Set(['错误', '错'])

export interface SkippedFragment {
  text: string
  issue: string
}

function isJudgmentChoices(choices: string[]): boolean {
  if (choices.length !== 2) return false
  const [a, b] = choices
  return (POSITIVE.has(a) && NEGATIVE.has(b)) || (NEGATIVE.has(a) && POSITIVE.has(b))
}

function buildQuestion(block: string, index: number, questionId: string): Question {
  const fail = (issue: string): never => {
    throw new Error('第 ' + (index + 1) + ' 题' + issue)
  }
  const lines = block.split('\n').map((s) => s.trim())
  if (!lines[0] || /^[A-G]\.(?: |$)/.test(lines[0])) fail('缺少题干，请检查题目内容。')
  const stem = lines
    .shift()!
    .replace(/^\d{1,4}[.、．]\s+/, '')
    .trim()
  if (!stem) fail('缺少题干，请检查题目内容。')
  const choices: string[] = []
  while (lines.length && /^[A-G]\.(?: |$)/.test(lines[0])) {
    const choice = lines.shift()!
    if (choice[0] !== LETTERS[choices.length]) {
      fail('的选项应从 A 开始连续排列，内容不能为空。')
    }
    const text = choice.slice(2).trim()
    if (!text) fail('的选项内容不能为空。')
    choices.push(text)
  }
  if (choices.length < 2) {
    const snippet = block.replace(/\s+/g, ' ').slice(0, 40)
    fail(
      `未识别到两个以上选项（原文片段：「${snippet}」）。若是简答/论述提纲或页眉残片可直接忽略；若是选择题请点「返回修改」补全选项。`,
    )
  }
  if (new Set(choices).size !== choices.length) fail('有重复选项，请检查后再导入。')

  const answerLine = lines.shift()
  const answerBody = (answerLine?.match(/^答案：(.*)$/)?.[1] ?? '').trim().toUpperCase()
  if (!answerLine || !/^[A-G]+$/.test(answerBody)) fail('缺少有效答案，或答案格式不正确。')
  const correct = Array.from(answerBody, (c) => LETTERS.indexOf(c))
  if (correct.some((i) => i < 0 || i >= choices.length) || new Set(correct).size !== correct.length)
    fail('答案与选项不匹配（答案字母超出选项范围或重复）。')

  let reason = '导入时未填写解析。'
  if (lines.length) {
    const reasonMatch = lines.shift()!.match(/^解析：([\s\S]*)$/)
    if (!reasonMatch || lines.length) return fail('的答案后只能填写解析。')
    const parsedReason = reasonMatch[1].trim()
    if (parsedReason) reason = parsedReason
  }

  return {
    id: questionId,
    stem,
    kind: isJudgmentChoices(choices) ? ('判断' as const) : undefined,
    choices,
    correct,
    hint: '先排除不符合题干条件的选项。',
    reason,
  }
}

// 严格解析：任何一块不合法都抛出错误（供逐题编辑与 AI 整理结果核验使用）。
export function parseBank(raw: string, name: string, id: string): Bank {
  if (!name.trim() || !raw.trim()) throw new Error('请填写题库名称和题目。')
  const formatted = formatBank(raw)
  if (!formatted.trim()) throw new Error('未识别到有效题目，请检查题目内容。')
  const questions = formatted
    .split(/\n\n+/)
    .map((block, index) => buildQuestion(block, index, id + '-' + index))
  return { id, name: name.trim(), topic: '本机导入', questions }
}

// 自动识别导入：能识别的题直接生成题目；个别残段/页脚不拖累整份，列入 skipped 展示原文。
export function parseBankAuto(
  raw: string,
  name: string,
  id: string,
): { bank: Bank; skipped: SkippedFragment[] } {
  if (!name.trim() || !raw.trim()) throw new Error('请填写题库名称和题目。')
  const formatted = formatBank(raw)
  if (!formatted.trim()) throw new Error('未识别到有效题目，请检查题目内容。')
  const questions: Question[] = []
  const skipped: SkippedFragment[] = []
  let firstError: Error | undefined

  for (const [index, block] of formatted.split(/\n\n+/).entries()) {
    try {
      const q = buildQuestion(block, index, '')
      questions.push({ ...q, id: id + '-' + questions.length })
    } catch (e) {
      const err = e as Error
      firstError ??= err
      skipped.push({ text: block, issue: err.message })
    }
  }

  if (!questions.length) throw firstError ?? new Error('未识别到有效题目，请检查题目内容。')
  return { bank: { id, name: name.trim(), topic: '本机导入', questions }, skipped }
}

export function exportText(q: Bank['questions'][number]) {
  return [
    q.stem,
    ...q.choices.map((v, i) => 'ABCDEFG'[i] + '. ' + v),
    '答案：' + q.correct.map((i) => 'ABCDEFG'[i]).join(''),
    ...(q.reason && q.reason !== '导入时未填写解析。' ? ['解析：' + q.reason] : []),
  ].join('\n')
}

export function fingerprint(q: Bank['questions'][number]) {
  return JSON.stringify(
    [q.stem, ...q.choices.slice().sort()].map((v) => v.normalize('NFKC').replace(/\s+/g, '')),
  )
}
