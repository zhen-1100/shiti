import { catalog } from './web'
import type { Bank } from './bank'
import type { Question } from './quiz'
import { chapterIndex, type Chapter } from './topics'

interface Guide {
  extra: Question[]
  notes: Record<string, Pick<Question, 'guide' | 'links' | 'kindCode'>>
  blocked: string[]
}
const raw = Object.values(
  import.meta.glob<string>('./local/guide.json', { query: '?raw', eager: true, import: 'default' }),
)[0]
const guide: Guide = raw ? JSON.parse(raw) : { extra: [], notes: {}, blocked: [] }
interface Review {
  hold: string[]
  restore: string[]
  suppress: string[]
  revisions: Record<string, Partial<Question>>
  topics: Chapter[]
}
const review = Object.values(
  import.meta.glob<Review>('./local/review.json', { eager: true, import: 'default' }),
)[0]
const blocked = new Set(guide.blocked)
for (const id of review?.restore ?? []) blocked.delete(id)
for (const id of review?.hold ?? []) blocked.add(id)
const suppress = new Set(review?.suppress)
const figures = import.meta.glob<string>(
  ['./local/figures/306-2010-96.jpg', './local/figures/306-2026-42.jpg', './local/figures/*.png'],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
)
const shared: Record<string, string> = {
  '306-2010-97': '306-2010-96',
  '306-2010-98': '306-2010-96',
  '306-2013-94': '306-2013-93',
  '306-2013-95': '306-2013-93',
}
const requiresImage = new Set([
  ...Object.values(shared),
  '306-2018-128',
  '306-2018-129',
  '306-2026-42',
])

const annual = import.meta.env.MODE === 'web' ? catalog.annual : Object.values(
  import.meta.glob<Bank[]>('./local/[0-9]*.json*', { eager: true, import: 'default' }),
).flat()
const grouped = new Map<number, Question[]>()
for (const q of [...annual.flatMap((b) => b.questions), ...guide.extra]) {
  if (blocked.has(q.id)) continue
  Object.assign(q, guide.notes[q.id], review?.revisions[q.id])
  if (suppress.has(q.id)) q.guide = undefined
  const imageId = shared[q.id] ?? q.id
  if (requiresImage.has(imageId)) {
    q.figure =
      figures['./local/figures/' + imageId + '.png'] ??
      figures['./local/figures/' + imageId + '.jpg']
    if (!q.figure) continue
  }
  const list = grouped.get(q.year!) ?? []
  list.push(q)
  grouped.set(q.year!, list)
}
export const examBanks: Bank[] = [...grouped]
  .sort(([a], [b]) => b - a)
  .map(([year, questions]) => ({
    id: 'exam-' + year,
    name: year + ' 年真题',
    topic: '306 西医综合',
    questions,
  }))
export function branch(q: Question) {
  return q.id.endsWith('-clinical') ? '临床' : q.id.endsWith('-basic') ? '基础' : ''
}
export function sourceTitle(q: Question) {
  return q.year ? q.year + ' 年 ' + branch(q) + '第 ' + q.number + ' 题' : q.stem.slice(0, 24)
}
const canonical = new Map<string, Question>()
export const byYear = new Map<number, Question[]>()
for (const q of examBanks.flatMap((b) => b.questions)) {
  if (!q.year || canonical.has(q.id)) throw new Error('年度题目编号异常 ' + q.id)
  canonical.set(q.id, q)
  const list = byYear.get(q.year) ?? []
  list.push(q)
  byYear.set(q.year, list)
}
for (const list of byYear.values()) list.sort((a, b) => a.number! - b.number!)
const mapping = import.meta.env.MODE === 'web' ? catalog.mapping : Object.values(
  import.meta.glob<Chapter[]>('./local/topics.json*', { eager: true, import: 'default' }),
).flat()
for (const row of review?.topics ?? []) {
  const chapter = mapping.find((c) => c.subject === row.subject && c.name === row.name)
  if (chapter) chapter.ids.push(...row.ids)
  else mapping.push(row)
}
export const subjects = chapterIndex(canonical, mapping)
for (const subject of subjects)
  for (const chapter of subject.chapters)
    for (const q of chapter.list) {
      if (!q.links?.length) q.links = [subject.subject + ' / ' + chapter.name]
    }
