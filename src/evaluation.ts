import { examBanks } from './papers'
import { questionSubject, names } from './topics'
import { complete, settings } from './model'
import {
  searchBooks,
  questionQuery,
  evidenceList,
  citationRule,
  checkReferences,
  type Method,
} from './library'
import type { Question } from './quiz'

export const modes = {
  direct: '直接作答',
  bm25: '关键词',
  vector: 'TF-IDF 向量',
  hybrid: '混合检索',
  rerank: '混合重排',
}
export type Mode = keyof typeof modes
const letters = (q: Question) =>
  q.correct
    .map((i) => 'ABCDEFG'[i])
    .sort()
    .join('')
export function samples(size: number) {
  const pool = examBanks.flatMap((b) => b.questions).filter((q) => !q.figure && q.correct.length)
  const bySubject = names.map((name) => pool.filter((q) => questionSubject(q) === name))
  const selected: Question[] = []
  for (let i = 0; i < size; i++) {
    const subject = i % names.length
    const group = bySubject[subject]
    const quota = Math.ceil((size - subject) / names.length)
    const round = Math.floor(i / names.length)
    // 每个学科按本次抽题量等分，取各区间中点，便于复现。
    if (group.length) selected.push(group[Math.floor(((round + 0.5) * group.length) / quota)])
  }
  return selected
}
export async function evaluate(q: Question, mode: Mode, signal: AbortSignal) {
  const start = performance.now()
  const items = mode === 'direct' ? [] : await searchBooks(questionQuery(q), mode as Method)
  const context = {
    材料: q.context,
    题干: q.stem,
    选项: q.choices.map((s, i) => 'ABCDEFG'[i] + '. ' + s),
    教材: evidenceList(items),
  }
  let tokens: number | null = null
  const reply = await complete(
    [
      {
        role: 'system',
        content:
          '第一行仅输出所选选项字母（如 AC），第二行简述依据。' +
          (items.length ? citationRule : ''),
      },
      { role: 'user', content: JSON.stringify(context) },
    ],
    signal,
    550,
    undefined,
    undefined,
    undefined,
    (total) => {
      tokens = total
    },
  )
  const raw = reply
    .trim()
    .split('\n')[0]
    .toUpperCase()
    .replace(/[、,，\s*]/g, '')
  const answer = /^[A-G]+$/.test(raw) ? raw.split('').sort().join('') : '格式异常'
  const expected = letters(q)
  return {
    id: q.id,
    tokens,
    context: q.context,
    choices: q.choices,
    subject: questionSubject(q),
    stem: q.stem,
    mode,
    model: settings.value.model,
    answer,
    expected,
    correct: answer === expected,
    ms: Math.round(performance.now() - start),
    citation: items.length ? checkReferences(reply, items.length) : '无资料',
    reply,
    items,
    review: '',
  }
}
export type Result = Awaited<ReturnType<typeof evaluate>>
