import { request, save } from './web'
import type { Bank } from './bank'
import type { Backup } from './backup'
import type { Question, RecordEntry } from './quiz'
import type { Draft } from './study'
import type { ChatTurn } from './model'

export async function load() {
  const state = await request<Backup>('progress')
  return { ...state, history: state.days, last: state.draft, removed: state.removed ?? [] }
}

interface Result {
  records: Record<string, RecordEntry>
  days: Record<string, string[]>
}

type Answer = { q: Question; picks: number[] }

async function sendAnswers(answers: Answer[], draft: Draft | null) {
  const items = answers.filter((a) => a.picks.length).map(({ q, picks }) => ({ id: q.id, picks }))
  const data = { items, draft, requestId: crypto.randomUUID() }
  try {
    return await save<Result>('answers', data)
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
    return save<Result>('answers', data)
  }
}

export function submitBatch(items: Answer[]) {
  return sendAnswers(items, null)
}

export async function submit(q: Question, picks: number[], draft: Draft | null) {
  const { records, days } = await sendAnswers([{ q, picks }], draft)
  const [date, ids] = Object.entries(days)[0]
  return { result: records[q.id], day: { date, ids } }
}

export const saveDraft = (value: Draft) => save('save/drafts', { key: 'last', value })
export const clearDraft = () => save('save/drafts', { key: 'last' })
export const addBank = (value: Bank) => save('save/imported', { key: value.id, value })
export const deleteBank = (key: string) => save('save/imported', { key })
export const bookmark = (key: string, enabled: boolean) =>
  save('save/bookmarks', { key, value: enabled ? key : null })
export const removeWrong = (key: string) => save('save/removed', { key, value: key })
export const loadChat = (key: string) =>
  request<{ history: ChatTurn[]; sources?: string[] } | null>('chat?key=' + encodeURIComponent(key))
export const writeChat = (key: string, history: ChatTurn[]) =>
  save('save/chats', { key, value: history.length ? { history: history.slice(-20) } : null })
export const restoreProgress = (data: Backup) => save('restore', data)

export async function exportProgress() {
  const { backup } = await import('./backup')
  return backup.parse(await request('progress'))
}
