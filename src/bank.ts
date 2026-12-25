import type { Question } from './quiz'

export interface Bank {
  id: string
  name: string
  topic: string
  questions: Question[]
}
