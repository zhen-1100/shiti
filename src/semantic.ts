import { currentKey, settings } from './model'
import type { Passage } from './library'

// Optional second stage for the passages selected by local retrieval.
export async function semanticOrder(
  query: string,
  passages: Passage[],
  embedding: string,
  reranker: string,
  signal: AbortSignal,
) {
  const documents = passages.map((p) => p.title + ' ' + p.chapter + ' ' + p.body)
  async function post(path: string, body: object) {
    const response = await fetch(settings.value.base + '/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + currentKey() },
      body: JSON.stringify(body),
      credentials: 'omit',
      redirect: 'error',
      signal,
    })
    if (!response.ok) throw Error('模型服务返回 ' + response.status + '，请检查接口和模型名称。')
    return response.json()
  }
  let order = documents.map((_, i) => i)
  if (embedding.trim()) {
    const response = await post('embeddings', {
      model: embedding.trim(),
      input: [query, ...documents],
    })
    const vectors: number[][] = response.data
      .sort((a: { index: number }, b: { index: number }) => a.index - b.index)
      .map((r: { embedding: number[] }) => r.embedding)
    if (
      vectors.length !== documents.length + 1 ||
      !vectors[0]?.length ||
      vectors.some((v) => v.length !== vectors[0].length || !v.every(Number.isFinite))
    )
      throw Error('向量响应格式错误')
    const norm = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1
    const scores = vectors
      .slice(1)
      .map((v) => v.reduce((s, x, i) => s + x * vectors[0][i], 0) / (norm(v) * norm(vectors[0])))
    order.sort((a, b) => scores[b] - scores[a])
  }
  if (reranker.trim()) {
    const response = await post('rerank', {
      model: reranker.trim(),
      query,
      documents: order.map((i) => documents[i]),
      top_n: order.length,
    })
    const ranked: number[] = response.results.map((r: { index: number }) => order[r.index])
    if (
      ranked.length !== order.length ||
      ranked.some((i) => i === undefined) ||
      new Set(ranked).size !== order.length
    )
      throw Error('重排序响应格式错误')
    order = ranked
  }
  return order.map((i) => passages[i])
}
