import { questionTypeLabel, type Question, type RecordEntry } from './quiz.ts'

export type GradingMode = 'practice' | 'exam'

export interface StudyDay {
  date: string
  ids: string[]
}
export interface PageState {
  picks: number[]
  result: boolean | null
}
export interface Draft {
  pages?: Record<string, PageState>
  answered?: number
  reading?: boolean
  grading?: GradingMode
  annual?: number
  legacyCount?: number
  legacyScore?: number
  title: string
  ids: string[]
  index: number
  score: number
  picks: number[]
  seconds: number
}

// 日历热力图按当天刷题数量分档：0 题不亮，小于 100 题「少」，小于 200 题「中」，200 题及以上「多」。
export function studyLevel(count: number): 0 | 1 | 2 | 3 {
  return count <= 0 ? 0 : count < 100 ? 1 : count < 200 ? 2 : 3
}

export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
}
export function offsetDay(key: string, delta: number) {
  const date = new Date(key + 'T12:00:00')
  date.setDate(date.getDate() + delta)
  return dayKey(date)
}

export function daysUntil(key: string, target: string) {
  return Math.round((Date.parse(target) - Date.parse(key)) / 86400000)
}

export function streak(today: string, days: Record<string, string[]>) {
  let day = days[today]?.length ? today : offsetDay(today, -1)
  let count = 0
  while (days[day]?.length) {
    count++
    day = offsetDay(day, -1)
  }
  return count
}

export interface ReportSource {
  q: Question
  picks: number[]
  result: boolean | null
  legacy?: boolean
}
export interface ReportItem extends ReportSource {
  unanswered: boolean
}
export interface TypeStat {
  label: string
  total: number
  correct: number
  rate: number
}
export interface SessionReport {
  total: number
  correct: number
  wrong: number
  unanswered: number
  rate: number
  seconds: number
  items: ReportItem[]
  types: TypeStat[]
  wrongQuestions: Question[]
  // 仅年份入口的 2017 年及以后整卷才有值；其他练习为 undefined，报告页不显示总分。
  annualScore?: number
}

// 2017 年起 306 真题按题号区间计分，满分 300：1–40 与 116–135 每题 1.5 分，41–115 与 136–165 每题 2 分。
// 仅适用于 2017 年及以后的整卷（165 题）；更早的卷子题号与分值结构不同，不计分。
export const ANNUAL_SCORE_MIN_YEAR = 2017
export const ANNUAL_SCORE_FULL = 300

export function annualPoint(number: number | undefined): number {
  if (!number || number < 1 || number > 165) return 0
  if (number <= 40) return 1.5
  if (number <= 115) return 2
  if (number <= 135) return 1.5
  return 2
}

// 逐题累加答对题目的分值；未答与答错不计分。分母固定为 300，与实际作答题数无关。
export function annualScore(items: ReportSource[]): number {
  let total = 0
  for (const item of items) if (item.result === true) total += annualPoint(item.q.number)
  return total
}

export function buildReport(
  items: ReportSource[],
  seconds: number,
  legacyScore = 0,
  annualYear?: number,
): SessionReport {
  const rows = items.map((item) => ({
    ...item,
    unanswered: !item.legacy && item.result === null && item.picks.length === 0,
  }))
  const correct = legacyScore + rows.filter((r) => r.result === true).length
  const unanswered = rows.filter((r) => r.unanswered).length
  const wrong = Math.max(0, items.length - correct - unanswered)
  const total = items.length
  const typeMap = new Map<string, { total: number; correct: number }>()
  for (const row of rows) {
    if (row.result === null) continue
    const label = questionTypeLabel(row.q)
    const entry = typeMap.get(label) ?? { total: 0, correct: 0 }
    entry.total++
    if (row.result) entry.correct++
    typeMap.set(label, entry)
  }
  const types = [...typeMap.entries()].map(([label, s]) => ({
    label,
    total: s.total,
    correct: s.correct,
    rate: s.total ? Math.round((100 * s.correct) / s.total) : 0,
  }))
  return {
    total,
    correct,
    wrong,
    unanswered,
    rate: total ? Math.round((100 * correct) / total) : 0,
    seconds,
    items: rows,
    types,
    wrongQuestions: rows
      .filter((r) => !r.unanswered && !r.legacy && r.result === false)
      .map((r) => r.q),
    ...(annualYear !== undefined && annualYear >= ANNUAL_SCORE_MIN_YEAR
      ? { annualScore: annualScore(items) }
      : {}),
  }
}

// 昨日错题：最近一次答错发生在昨天，且当前仍未答对。
export function wrongOnDay(list: Question[], records: Record<string, RecordEntry>, day: string) {
  return list.filter((q) => {
    const r = records[q.id]
    return !!r && !r.lastCorrect && dayKey(new Date(r.at)) === day
  })
}

export function duration(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

// 先练最近一次答错的题，再练未做题，最后回顾最久没练的题。
export function recommend(questions: Question[], records: Record<string, RecordEntry>) {
  const priority = (q: Question) => (!records[q.id] ? 1 : records[q.id].lastCorrect ? 2 : 0)
  return [...questions]
    .sort(
      (a, b) => priority(a) - priority(b) || (records[a.id]?.at ?? 0) - (records[b.id]?.at ?? 0),
    )
    .slice(0, 4)
}
export function reviewPlan(
  banks: { name: string; questions: Question[] }[],
  records: Record<string, RecordEntry>,
) {
  const groups = new Map<string, Question[]>()
  for (const bank of banks)
    for (const q of bank.questions) {
      const key = q.links?.[0]?.split(' / ').slice(0, 2).join(' / ') || bank.name
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(q)
    }
  return [...groups.entries()]
    .map(([name, items]) => {
      const wrong = items.filter((q) => records[q.id]?.lastCorrect === false)
      const attempted = items.filter((q) => records[q.id]).length
      const unseen = items.filter((q) => !records[q.id])
      const questions = [
        ...wrong.sort((a, b) => records[a.id].at - records[b.id].at).slice(0, 5),
        ...unseen.slice(0, 2),
      ]
      return { name, attempted, wrong: wrong.length, questions }
    })
    .filter((g) => g.wrong)
    .sort((a, b) => b.wrong / (b.attempted + 3) - a.wrong / (a.attempted + 3))
    .slice(0, 3)
}
