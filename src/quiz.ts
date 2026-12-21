export interface Question {
  id: string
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
