export interface Question {
  id: string
  figure?: string
  guide?: string
  examNote?: string
  links?: string[]
  kindCode?: string
  fromGuide?: boolean
  year?: number
  number?: number
  sourcePage?: number
  sourceEdition?: number
  answerPage?: number
  answerEdition?: number
  stem: string
  choices: string[]
  correct: number[]
  reason: string
  hint: string
  context?: string
  kind?: '判断' | '共用选项' | '共用题干'
}

export function grade(question: Question, picks: number[]): boolean {
  const unique = new Set(picks)
  return (
    picks.length > 0 &&
    unique.size === picks.length &&
    question.correct.length === picks.length &&
    question.correct.every((i) => unique.has(i))
  )
}

// 306 真题的 kindCode（A 单选 / B 共用选项 / C 比较单选 / X 多选）或题面结构推导题型标签。
export function questionTypeLabel(q: Question): string {
  if (q.kind === '判断') return '判断题'
  if (q.kind === '共用选项' || q.kindCode === 'B') return 'B型共用'
  if (q.kindCode === 'C') return 'C型比较'
  if (q.kindCode === 'X' || q.correct.length > 1) return 'X型多选'
  return 'A型单选'
}

export interface RecordEntry {
  id: string
  attempts: number
  passes: number
  lastCorrect: boolean
  at: number
}

export function record(q: Question, picks: number[], previous?: RecordEntry): RecordEntry {
  const pass = grade(q, picks)
  return {
    id: q.id,
    attempts: (previous?.attempts ?? 0) + 1,
    passes: (previous?.passes ?? 0) + Number(pass),
    lastCorrect: pass,
    at: Date.now(),
  }
}
