import type { Question } from './quiz'

const grams = (input: string) => {
  const chars = input.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
  const terms = new Set<string>()
  for (let i = 1; i < chars.length; i++) terms.add(chars.slice(i - 1, i + 1))
  return terms
}
// An inverted index built only on the first search. Private imports never enter it.
export function createIndex(pool: Question[]) {
  const postings = new Map<string, number[]>()
  const lengths: number[] = []
  pool.forEach((q, i) => {
    const terms = grams(
      (q.context ?? '') +
        q.stem +
        ' ' +
        (q.links?.map((l) => l.split(' / ').at(-1)).join(' ') ?? ''),
    )
    lengths.push(terms.size)
    for (const term of terms) {
      const ids = postings.get(term) ?? []
      ids.push(i)
      postings.set(term, ids)
    }
  })
  // 每个章节为一维，用词与章节的共现强度表示题意，不向外部服务发送题库。
  const chapters = (q: Question) =>
    (q.links ?? []).map((l) => l.split(' / ').slice(0, 2).join(' / '))
  const labels = [...new Set(pool.flatMap(chapters))]
  const docs = pool.map((q) => [...new Set(chapters(q))].map((l) => labels.indexOf(l)))
  const counts = labels.map(() => 0)
  for (const ids of docs) for (const i of ids) counts[i]++
  const vocabulary = new Map<string, [number, number][]>()
  for (const [word, ids] of postings) {
    if (ids.length < 2 || ids.length > pool.length * 0.15) continue
    const hits = new Map<number, number>()
    for (const i of ids) for (const label of docs[i]) hits.set(label, (hits.get(label) ?? 0) + 1)
    const weights: [number, number][] = []
    for (const [label, n] of hits)
      if (n > 1) weights.push([label, n / Math.sqrt(counts[label] * ids.length)])
    if (weights.length) vocabulary.set(word, weights)
  }
  function vector(terms: Set<string>, q: Question) {
    const v = new Float32Array(labels.length)
    for (const t of terms) for (const [i, w] of vocabulary.get(t) ?? []) v[i] += w
    for (const label of chapters(q)) {
      const i = labels.indexOf(label)
      if (i >= 0) v[i] += 2
    }
    const norm = Math.sqrt(v.reduce((total, x) => total + x * x, 0)) || 1
    return v.map((x) => x / norm)
  }
  const vectors = pool.map((q) => vector(grams((q.context ?? '') + q.stem), q))
  return (current: Question, ask: string) => {
    if (!current.year) return []
    const scores = new Map<number, number>()
    const terms = grams((current.context ?? '') + current.stem)
    const focus = grams(ask)
    for (const term of new Set([...terms, ...focus])) {
      const ids = postings.get(term)
      if (!ids || ids.length > pool.length * 0.15) continue
      const weight = Math.log(1 + pool.length / ids.length) * (focus.has(term) ? 2 : 1)
      for (const i of ids) scores.set(i, (scores.get(i) ?? 0) + weight)
    }
    const query = vector(new Set([...terms, ...focus]), current)
    for (let i = 0; i < vectors.length; i++) {
      let cosine = 0
      for (let j = 0; j < query.length; j++) cosine += query[j] * vectors[i][j]
      if (cosine > 0.35) scores.set(i, (scores.get(i) ?? 0) + 12 * cosine)
    }
    return [...scores]
      .filter(
        ([i]) =>
          pool[i].id !== current.id &&
          (pool[i].stem !== current.stem || pool[i].context !== current.context),
      )
      .map(([i, score]) => {
        const q = pool[i]
        const exact = q.links?.some((link) => current.links?.includes(link))
        return { q, score: (exact ? 30 : 0) + score / Math.sqrt(1 + lengths[i] / 50) }
      })
      .filter((r) => r.score >= 7)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((r) => r.q)
  }
}
