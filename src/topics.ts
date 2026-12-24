import type { Question } from './quiz'
export const names = ['生理学', '生物化学', '病理学', '内科学', '外科学', '人文精神'] as const

// 章节链接首段即学科名（如“内科学 / 第2篇…”），未关联考点的自定义题返回空串。
export function questionSubject(q: Question): string {
  for (const link of q.links ?? []) {
    const first = link.split(' / ')[0]?.trim() ?? ''
    if ((names as readonly string[]).includes(first)) return first
  }
  return ''
}
export interface Chapter {
  subject: (typeof names)[number]
  name: string
  ids: string[]
}

// 一个题号可以属于多章。仅在同一章内去重，学科总题量按题号计。
export function chapterIndex(questions: Map<string, Question>, rows: Chapter[]) {
  return names.map((subject) => {
    const ids = new Set<string>()
    const chapters = rows
      .filter((row) => row.subject === subject)
      .map((row) => {
        const list: Question[] = []
        for (const id of new Set(row.ids)) {
          const q = questions.get(id)
          if (q) {
            list.push(q)
            ids.add(id)
          }
        }
        return { name: row.name, list }
      })
    return { subject, chapters, count: ids.size }
  })
}
