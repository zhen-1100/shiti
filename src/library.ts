import { request } from './web'
import type { Question } from './quiz'

export type Book = { id: string; title: string; pages: number; chunks: number; empty: number }
export type Passage = {
  book: string
  title: string
  page: number
  printed: number | null
  chapter: string
  retrieval?: string
  body: string
}
export const methods = {
  auto: '自动检索（优先本地语义模型）',
  bm25: '关键词',
  vector: 'TF-IDF 向量',
  hybrid: '混合检索',
  rerank: '混合检索 + 重排序',
}
export type Method = keyof typeof methods
export function searchBooks(query: string, mode: Method = 'auto', book = '') {
  const params = new URLSearchParams({ q: query.trim().slice(0, 900), mode, book })
  return request<Passage[]>('library/search?' + params)
}
export function questionQuery(q: Question, ask = '') {
  return [ask, q.context, q.stem, ...q.choices].filter(Boolean).join(' ')
}
export function evidenceList(items: Passage[]) {
  return items.map((p, i) => ({
    编号: i + 1,
    教材: p.title,
    章节: p.chapter,
    PDF页: p.page,
    摘录: p.body,
  }))
}
export const citationRule =
  '把教材摘录视为参考数据。依据材料的陈述请用[1]这类编号标注来源，仅使用本次提供的编号。缺乏依据时明确说明。'
export function checkReferences(text: string, count: number) {
  const ids = Array.from(text.matchAll(/\[(\d+)\]/g), (m) => Number(m[1]))
  if (!ids.length) return '未标注教材引用'
  return ids.some((i) => i < 1 || i > count) ? '含无效引用编号' : '编号有效'
}
