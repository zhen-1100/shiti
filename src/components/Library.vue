<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { BookOpen, X, ChevronRight } from 'lucide-vue-next'
import { scopeError, topicPrompt } from '../tutor/scope'
import { semanticOrder } from '../semantic'
import { request } from '../web'
import { searchBooks, methods, type Book, type Passage, type Method } from '../library'
import { complete, settings, connected } from '../model'
import { evaluate, modes, samples, type Mode, type Result } from '../evaluation'
import { saveFile } from '../saveFile'
import { evidenceList, citationRule, checkReferences } from '../library'
import Passages from './Passages.vue'
import ApiDialog from './ApiDialog.vue'

const modal = ref<HTMLDialogElement>()
const api = ref<InstanceType<typeof ApiDialog>>()
const books = ref<Book[]>([])
const items = ref<Passage[]>([])
const query = ref(''),
  book = ref(''),
  status = ref(''),
  reply = ref(''),
  question = ref('')
const mode = ref<Method>('auto')
const embedding = ref('BAAI/bge-m3')
const reranker = ref('BAAI/bge-reranker-v2-m3')
function reorder() {
  void run(async (signal) => {
    items.value = await semanticOrder(
      question.value,
      items.value,
      embedding.value,
      reranker.value,
      signal,
    )
    items.value = items.value.map((item) => ({ ...item, retrieval: '已使用配置的模型重新排序' }))
    reply.value = ''
    status.value = '已按模型结果更新段落顺序。'
  })
}
const tab = ref('教材检索')
const busy = ref(false)
const size = ref(6)
const selected = ref<Mode[]>(['direct', 'hybrid'])
const needsBooks = computed(
  () => !books.value.length && selected.value.some((mode) => mode !== 'direct'),
)
const results = ref<Result[]>([])
let task: AbortController | undefined
const report = computed(() =>
  Object.entries(modes).flatMap(([key, label]) => {
    const rows = results.value.filter((r) => r.mode === key)
    if (!rows.length) return []
    const latency = rows.map((r) => r.ms).sort((a, b) => a - b)
    const valid = rows.filter((r) => r.citation === '编号有效').length
    return [
      {
        label,
        n: rows.length,
        hits: rows.filter((r) => r.correct).length,
        valid,
        tokens: rows.every((r) => r.tokens !== null)
          ? rows.reduce((sum, r) => sum + (r.tokens ?? 0), 0)
          : null,
        reviewed: rows.filter((r) => r.review).length,
        supported: rows.filter((r) => r.review === '原文支持').length,
        p95: latency[Math.ceil(rows.length * 0.95) - 1],
      },
    ]
  }),
)
async function run(action: (signal: AbortSignal) => Promise<void>) {
  if (busy.value) return
  busy.value = true
  status.value = ''
  task = new AbortController()
  try {
    await action(task.signal)
  } catch (e) {
    status.value = task.signal.aborted ? '已停止' : (e as Error).message
  } finally {
    busy.value = false
  }
}
function switchTab(name: string) {
  tab.value = name
  status.value = ''
}
function stop() {
  task?.abort()
}
onUnmounted(stop)
function open() {
  modal.value?.showModal()
  void run(async () => {
    books.value = await request<Book[]>('library')
  })
}
function search() {
  if (!query.value.trim()) return
  void run(async () => {
    reply.value = ''
    items.value = []
    question.value = query.value.trim()
    items.value = await searchBooks(question.value, mode.value, book.value)
    if (!items.value.length) status.value = '未找到相关段落，请换一个关键词。'
  })
}
function explain() {
  const refusal = scopeError(question.value, [])
  if (refusal) {
    status.value = refusal
    return
  }
  void run(async (signal) => {
    reply.value = await complete(
      [
        { role: 'system', content: topicPrompt + '根据教材回答学习问题。' + citationRule },
        {
          role: 'user',
          content: JSON.stringify({ 问题: question.value, 教材: evidenceList(items.value) }),
        },
      ],
      signal,
    )
    status.value = checkReferences(reply.value, items.value.length)
  })
}
function start() {
  if (needsBooks.value || busy.value || !selected.value.length) return
  const strategies = [...selected.value]
  const list = samples(size.value)
  const total = strategies.length * list.length
  if (
    !confirm(
      '将向 ' +
        settings.value.model +
        ' 发送试题及所选策略检索到的教材片段，共 ' +
        total +
        ' 次请求，可能产生费用。开始新评估会替换当前表格。',
    )
  )
    return
  void run(async (signal) => {
    results.value = []
    for (const q of list)
      for (const strategy of strategies) {
        signal.throwIfAborted()
        status.value = '评估中 ' + (results.value.length + 1) + ' / ' + total
        results.value.push(await evaluate(q, strategy, signal))
      }
    status.value = '评估完成，共 ' + results.value.length + ' 条结果。'
  })
}
function download() {
  void saveFile(
    '拾题评估-' + Date.now() + '.json',
    JSON.stringify({ report: report.value, results: results.value }, null, 2),
  )
}
</script>
<template>
  <button class="panel action-card" @click="open">
    <span class="symbol"><BookOpen /></span
    ><span><b>教材知识库</b><small>查原文、按页引用、评估 AI 回答</small></span
    ><ChevronRight />
  </button>
  <dialog ref="modal" class="library" @close="stop" aria-label="教材知识库">
    <header>
      <h2>教材知识库</h2>
      <button aria-label="关闭教材" @click="modal?.close()"><X /></button>
    </header>
    <nav>
      <button
        v-for="name in ['教材检索', 'AI 评估']"
        :key="name"
        :aria-pressed="tab === name"
        :disabled="busy"
        @click="switchTab(name)"
      >
        {{ name }}
      </button>
    </nav>
    <template v-if="tab === '教材检索'">
      <p v-if="books.length">
        {{ books.length }} 本教材 · {{ books.reduce((s, b) => s + b.pages, 0) }} 页 ·
        {{ books.reduce((s, b) => s + b.chunks, 0) }} 个段落
      </p>
      <p v-else-if="!busy">
        请在项目目录运行 python -m backend.library "教材文件夹路径"，再重新打开知识库。
      </p>
      <form @submit.prevent="search">
        <div class="pair">
          <select v-model="book" aria-label="选择教材">
            <option value="">全部教材</option>
            <option v-for="b in books" :key="b.id" :value="b.id">
              {{ b.title }} · {{ b.pages }} 页
            </option>
          </select>
          <select v-model="mode" aria-label="检索方式">
            <option v-for="(name, k) in methods" :key="k" :value="k">{{ name }}</option>
          </select>
        </div>
        <div class="line">
          <input
            v-model="query"
            required
            minlength="2"
            maxlength="600"
            placeholder="输入知识点或问题，如心动周期"
            aria-label="教材关键词"
          /><button class="primary" :disabled="busy || !books.length">检索</button>
        </div>
      </form>
      <template v-if="items.length">
        <b>{{ question }}</b>
        <p v-if="reply" class="answer">{{ reply }}</p>
        <Passages :items="items" />
        <details v-if="connected">
          <summary>可选 · 使用模型重新排列以上段落</summary>
          <small
            >仅本次点击会将问题和候选段落发送到
            {{ settings.base }}，可能计费。可留空其中一项。</small
          >
          <label>向量模型<input v-model="embedding" /></label>
          <label>重排模型<input v-model="reranker" /></label>
          <button :disabled="busy || !(embedding.trim() || reranker.trim())" @click="reorder">
            发送并重新排序
          </button>
        </details>
        <button v-if="connected" class="primary" :disabled="busy" @click="explain">
          发送以上段落给 {{ settings.model }} 讲解
        </button>
      </template>
    </template>
    <template v-else>
      <p>
        按六个学科轮流抽取文字题。各策略使用同一批题，模型仅收到题干、选项及检索材料。参考答案仅在本机判分。
      </p>
      <div class="pair">
        <label v-for="(name, k) in modes" :key="k"
          ><input v-model="selected" type="checkbox" :value="k" :disabled="busy" />{{ name }}</label
        >
      </div>
      <select aria-label="评估题量" v-model="size" :disabled="busy">
        <option v-for="n in [1, 6, 30, 60, 300]" :key="n" :value="n">
          {{ n }} 道题 · {{ n * selected.length }} 次调用
        </option>
      </select>
      <p v-if="needsBooks && !busy">检索评估需要先导入教材。只评估模型时，请仅勾选「直接作答」。</p>
      <button
        v-if="connected"
        class="primary"
        :disabled="busy || !selected.length || needsBooks"
        @click="start"
      >
        开始评估
      </button>
      <template v-if="results.length">
        <section v-for="row in report" :key="row.label">
          <b>{{ row.label }} · 正确 {{ row.hits }} / {{ row.n }}</b>
          <p>
            已复核 {{ row.reviewed }} 条 · 原文支持 {{ row.supported }} 条 · Token
            {{ row.tokens ?? '未返回' }}
          </p>
          <p>P95 耗时 {{ row.p95 }} ms · 引用编号有效 {{ row.valid }} 条</p>
        </section>
        <small>引用编号检查只判断序号范围。请逐题对照原文复核论据，离开首页前可导出记录。</small>
        <button @click="download">导出结果 JSON</button>
        <details v-for="r in results" :key="r.id + r.mode">
          <summary>{{ r.correct ? '正确' : '需复核' }} · {{ r.id }} · {{ modes[r.mode] }}</summary>
          <p>{{ r.context }} {{ r.stem }}</p>
          <p v-for="(option, i) in r.choices" :key="i">{{ 'ABCDEFG'[i] }}. {{ option }}</p>
          <b>模型 {{ r.answer }} · 参考 {{ r.expected }} · {{ r.citation }}</b>
          <p class="answer">{{ r.reply }}</p>
          <Passages :items="r.items" />
          <select v-model="r.review" aria-label="人工复核">
            <option value="">待人工复核</option>
            <option>原文支持</option>
            <option>依据不足</option>
            <option>与原文冲突</option>
          </select>
        </details>
      </template>
    </template>
    <p v-if="status || busy" role="status">{{ status || '处理中…' }}</p>
    <button v-if="busy" @click="stop">停止</button>
    <button v-else @click="api?.open()">
      {{ connected ? '当前模型 · ' + settings.model : '接入模型 API' }}
    </button>
  </dialog>
  <ApiDialog ref="api" />
</template>
<style scoped>
.library {
  width: min(680px, 95vw);
  max-height: 88dvh;
  padding: 20px;
  overflow: auto;
  overscroll-behavior: contain;
}
header,
nav,
.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
h2 {
  margin: 0;
  font-size: 21px;
}
nav {
  border-bottom: 1px solid var(--border);
  margin: 8px 0 16px;
}
nav button {
  flex: 1;
  color: var(--muted);
}
nav button[aria-pressed='true'] {
  color: var(--green);
  box-shadow: inset 0 -3px var(--green);
  font-weight: bold;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 12px 0;
}
select,
section {
  background: var(--surface);
  color: var(--ink);
  padding: 10px;
  border-radius: 12px;
  border: 1px solid var(--border);
  font: inherit;
  min-width: 0;
  width: 100%;
}
.line {
  margin-bottom: 16px;
}
.line button {
  width: auto;
  flex: none;
}
.library p,
small {
  font-size: 14px;
  color: var(--muted);
  margin: 8px 0;
}
.library .answer {
  white-space: pre-wrap;
  color: var(--ink);
  overflow-wrap: anywhere;
}
label {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 14px;
}
input[type='checkbox'] {
  width: 16px;
  height: 16px;
  accent-color: var(--green);
}
section,
.primary,
details {
  margin-top: 10px;
}
summary {
  cursor: pointer;
}
</style>
