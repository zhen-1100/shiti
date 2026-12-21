import { openDB, type DBSchema } from 'idb'
import { record, type Question, type RecordEntry } from './quiz'

interface LearningDB extends DBSchema {
  results: { key: string; value: RecordEntry }
  bookmarks: { key: string; value: string }
}

const db = openDB<LearningDB>('shiti', 1, {
  upgrade(database) {
    database.createObjectStore('results', { keyPath: 'id' })
    database.createObjectStore('bookmarks')
  },
})

export async function load() {
  const database = await db
  return Promise.all([database.getAll('results'), database.getAll('bookmarks')])
}

export async function submit(q: Question, picks: number[]) {
  const tx = (await db).transaction('results', 'readwrite')
  const result = record(q, picks, await tx.store.get(q.id))
  await tx.store.put(result)
  await tx.done
  return result
}

export async function bookmark(id: string, enabled: boolean) {
  const database = await db
  if (enabled) await database.put('bookmarks', id, id)
  else await database.delete('bookmarks', id)
}
