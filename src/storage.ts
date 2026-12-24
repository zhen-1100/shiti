import type { Backup } from './backup'
import { currentUser, scope, accountDbName } from './auth/session'
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { Bank } from './banks'
import { record, type Question, type RecordEntry } from './quiz'
import { dayKey, type Draft, type StudyDay } from './study'
import type { ChatTurn } from './model'

type StoreName =
  'results' | 'bookmarks' | 'days' | 'drafts' | 'notes' | 'imported' | 'chats' | 'removed'

interface LearningDB extends DBSchema {
  results: { key: string; value: RecordEntry }
  bookmarks: { key: string; value: string }
  days: { key: string; value: StudyDay }
  drafts: { key: string; value: Draft }
  chats: { key: string; value: { history: ChatTurn[]; sources?: string[] } }
  notes: { key: string; value: string }
  imported: { key: string; value: Bank }
  removed: { key: string; value: string }
}
type LearningDb = IDBPDatabase<LearningDB>
type WriteTx = IDBPTransaction<LearningDB, StoreName[], 'readwrite'>

const ALL_STORES: StoreName[] = [
  'results',
  'bookmarks',
  'days',
  'drafts',
  'notes',
  'imported',
  'chats',
  'removed',
]
const INLINE_KEY_STORES = new Set<StoreName>(['results', 'days', 'imported'])

function openLearningDb(name: string) {
  return openDB<LearningDB>(name, 5, {
    async upgrade(database, oldVersion, _, tx) {
      if (oldVersion < 4) database.createObjectStore('chats')
      if (oldVersion < 3) database.createObjectStore('notes')
      if (oldVersion < 5) database.createObjectStore('removed')
      if (oldVersion < 1) {
        database.createObjectStore('results', { keyPath: 'id' })
        database.createObjectStore('bookmarks')
      }
      if (oldVersion < 2) {
        database.createObjectStore('days', { keyPath: 'date' })
        database.createObjectStore('drafts')
        database.createObjectStore('imported', { keyPath: 'id' })
        // 早期版本只保留了每道题最后一次作答时间，据此回填打卡日期。
        const previous = await tx.objectStore('results').getAll()
        const history: Record<string, string[]> = {}
        for (const row of previous) {
          const date = dayKey(new Date(row.at))
          ;(history[date] ??= []).push(row.id)
        }
        for (const [date, ids] of Object.entries(history))
          await tx.objectStore('days').put({ date, ids })
      }
    },
  })
}

let dbPromise: Promise<LearningDb> | undefined

function database(): Promise<LearningDb> {
  const id = currentUser.value?.id
  if (!id) return Promise.reject(Error('请先登录后再访问学习记录。'))
  if (!dbPromise) {
    const pending = openLearningDb(accountDbName(id))
    dbPromise = pending
    pending.catch(() => {
      if (dbPromise === pending) dbPromise = undefined
    })
  }
  return dbPromise
}

export async function closeDatabase() {
  const pending = dbPromise
  dbPromise = undefined
  if (pending) (await pending).close()
}

async function writeResult(
  tx: WriteTx,
  q: Question,
  picks: number[],
  dayCache: Map<string, StudyDay>,
) {
  const results = tx.objectStore('results')
  const daysStore = tx.objectStore('days')
  const removedStore = tx.objectStore('removed')
  const row = record(q, picks, await results.get(q.id))
  const date = dayKey(new Date(row.at))
  let day = dayCache.get(date)
  if (!day) {
    const saved = await daysStore.get(date)
    day = { date, ids: [...(saved?.ids ?? [])] }
    dayCache.set(date, day)
  }
  if (!day.ids.includes(q.id)) day.ids.push(q.id)
  await results.put(row)
  await daysStore.put(day)
  // 再次作答后清除“手动移出错题”标记：若答错会重新进入错题本。
  await removedStore.delete(q.id)
  return row
}

export async function load() {
  const store = await database()
  const [results, bookmarks, history, last, imported, removed] = await Promise.all([
    store.getAll('results'),
    store.getAll('bookmarks'),
    store.getAll('days'),
    store.get('drafts', 'last'),
    store.getAll('imported'),
    store.getAll('removed'),
  ])
  return { results, bookmarks, history, last, imported, removed }
}

export async function submit(q: Question, picks: number[], next: Draft | null) {
  const tx = (await database()).transaction(['results', 'days', 'drafts', 'removed'], 'readwrite')
  const dayCache = new Map<string, StudyDay>()
  const result = await writeResult(tx, q, picks, dayCache)
  if (next) await tx.objectStore('drafts').put(next, 'last')
  else await tx.objectStore('drafts').delete('last')
  await tx.done
  const [day] = dayCache.values()
  return { result, day: day as StudyDay }
}

// 模考交卷：一次事务批量写入所有已作答题目；未作答的题不计入累计作答和错题本。
export async function submitBatch(items: { q: Question; picks: number[] }[]) {
  const tx = (await database()).transaction(['results', 'days', 'drafts', 'removed'], 'readwrite')
  const dayCache = new Map<string, StudyDay>()
  const records: Record<string, RecordEntry> = {}
  for (const item of items) {
    if (!item.picks.length) continue
    const row = await writeResult(tx, item.q, item.picks, dayCache)
    records[row.id] = row
  }
  await tx.objectStore('drafts').delete('last')
  await tx.done
  const days: Record<string, string[]> = {}
  for (const [date, day] of dayCache) days[date] = day.ids
  return { records, days }
}

export async function saveDraft(draft: Draft) {
  await (await database()).put('drafts', draft, 'last')
}
export async function clearDraft() {
  await (await database()).delete('drafts', 'last')
}
export async function addBank(bank: Bank) {
  await (await database()).put('imported', bank)
}
export async function bookmark(id: string, enabled: boolean) {
  const store = await database()
  if (enabled) await store.put('bookmarks', id, id)
  else await store.delete('bookmarks', id)
}
export async function removeWrong(id: string) {
  await (await database()).put('removed', id, id)
}

export async function loadChat(key: string) {
  return (await database()).get('chats', key)
}
export async function writeChat(key: string, history: ChatTurn[]) {
  const store = await database()
  if (history.length)
    await store.put(
      'chats',
      {
        history: history.slice(-20).map(({ role, content, sources }) => ({
          role,
          content,
          // 展开为普通数组，避免 Vue 响应式 Proxy 触发 IndexedDB DataCloneError。
          ...(sources?.length ? { sources: [...sources] } : {}),
        })),
      },
      key,
    )
  else await store.delete('chats', key)
}

export async function exportProgress(): Promise<Backup> {
  const store = await database()
  const tx = store.transaction(
    ['results', 'bookmarks', 'days', 'drafts', 'imported', 'notes', 'removed'],
    'readonly',
  )
  const [results, bookmarks, days, draft, imported, removed, keys, values] = await Promise.all([
    tx.objectStore('results').getAll(),
    tx.objectStore('bookmarks').getAll(),
    tx.objectStore('days').getAll(),
    tx.objectStore('drafts').get('last'),
    tx.objectStore('imported').getAll(),
    tx.objectStore('removed').getAll(),
    tx.objectStore('notes').getAllKeys(),
    tx.objectStore('notes').getAll(),
  ])
  const { backup } = await import('./backup')
  return backup.parse({
    version: 'shiti/1',
    elapsed: Number(localStorage.getItem(scope + 'elapsed')) || 0,
    results,
    bookmarks,
    days,
    draft,
    imported,
    removed,
    notes: keys.map((key, i) => [key, values[i]]),
  })
}

export async function restoreProgress(data: Backup) {
  const stores = ['results', 'bookmarks', 'days', 'drafts', 'imported', 'notes', 'removed'] as const
  const tx = (await database()).transaction(stores, 'readwrite')
  for (const name of stores) await tx.objectStore(name).clear()
  for (const row of data.results) await tx.objectStore('results').add(row)
  for (const row of data.days) await tx.objectStore('days').add(row)
  for (const row of data.imported) await tx.objectStore('imported').add(row)
  for (const id of data.bookmarks) await tx.objectStore('bookmarks').add(id, id)
  for (const id of data.removed ?? []) await tx.objectStore('removed').add(id, id)
  for (const [key, text] of data.notes) await tx.objectStore('notes').add(text, key)
  if (data.draft) await tx.objectStore('drafts').add(data.draft, 'last')
  await tx.done
  localStorage.setItem(scope + 'elapsed', String(data.elapsed))
}

// 删除自定义题库并级联清理相关记录、收藏、手动移除标记、笔记与对话。
export async function deleteBank(id: string) {
  if (!id.startsWith('local-')) throw Error('只能删除自定义题库。')
  const tx = (await database()).transaction(
    ['results', 'bookmarks', 'days', 'drafts', 'imported', 'notes', 'chats', 'removed'],
    'readwrite',
  )
  const store = tx.objectStore('imported')
  const bank = await store.get(id)
  if (!bank) throw Error('未找到该题库，可能已被删除。')
  const removedIds = new Set(bank.questions.map((q) => q.id))
  for (const key of removedIds) {
    for (const s of ['results', 'bookmarks', 'notes', 'removed'] as const)
      await tx.objectStore(s).delete(key)
    await tx.objectStore('chats').delete(key + '/hint')
    await tx.objectStore('chats').delete(key + '/review')
  }
  if ((await tx.objectStore('drafts').get('last'))?.ids.some((k) => removedIds.has(k)))
    await tx.objectStore('drafts').delete('last')
  const days = tx.objectStore('days')
  for (const day of await days.getAll()) {
    const ids = day.ids.filter((k) => !removedIds.has(k))
    if (ids.length === day.ids.length) continue
    if (ids.length) await days.put({ ...day, ids })
    else await days.delete(day.date)
  }
  await store.delete(id)
  await tx.done
}

// 仅把旧版游客库（'shiti'）的非空学习数据复制给首个注册账号，不删除原库。
export async function migrateGuestToAccount(targetName: string) {
  const guest = await openLearningDb('shiti')
  try {
    const entries: Array<{ name: StoreName; keys: IDBValidKey[]; values: unknown[] }> = []
    for (const name of ALL_STORES) {
      const keys = await guest.getAllKeys(name)
      if (!keys.length) continue
      const values = await guest.getAll(name)
      entries.push({ name, keys, values })
    }
    if (!entries.length) return false
    const target = await openLearningDb(targetName)
    try {
      const tx = target.transaction(ALL_STORES, 'readwrite')
      for (const { name, keys, values } of entries) {
        const table: { put(value: unknown, key?: string): Promise<unknown> } = tx.objectStore(name)
        for (let i = 0; i < values.length; i++) {
          if (INLINE_KEY_STORES.has(name)) await table.put(values[i])
          else await table.put(values[i], String(keys[i]))
        }
      }
      await tx.done
      return true
    } finally {
      target.close()
    }
  } finally {
    guest.close()
  }
}
