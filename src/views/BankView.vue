<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { Stethoscope, FilePlus2, ChevronRight, FileText, Trash2 } from 'lucide-vue-next'
import ImportTools from '../components/ImportTools.vue'
import YearShelf from '../components/YearShelf.vue'
import { subjects, byYear } from '../papers'
import { banks } from '../banks'
import type { Bank } from '../banks'
import { questionTypeLabel, type RecordEntry, type Question } from '../quiz'
import type { StartOptions } from '../usePractice'
import {
  parseBank,
  parseBankAuto,
  exportText,
  fingerprint,
  type SkippedFragment,
} from '../importBank'

const props = defineProps<{
  groups: Bank[]
  records: Record<string, RecordEntry>
  removeBank: (b: Bank) => Promise<void>
  add: (b: Bank) => Promise<void>
}>()
const emit = defineEmits<{
  start: [title: string, list: Question[], options?: StartOptions]
}>()
const mode = ref<'exam' | 'upload'>('exam')
const filters = ['历年真题', '考点顺序', '自定义'] as const
const filter = ref<(typeof filters)[number]>('历年真题')
const search = ref('')
const filtered = computed(() =>
  subjects
    .map((item) => ({
      ...item,
      chapters: item.chapters
        .map((c) =>
          !search.value || c.name.includes(search.value)
            ? c
            : {
                ...c,
                list: c.list.filter(
                  (q) =>
                    q.links?.some((l) => l.includes(search.value)) ||
                    q.stem.includes(search.value) ||
                    q.context?.includes(search.value) ||
                    (q.year && q.year + '-' + q.number === search.value),
                ),
              },
        )
        .filter((c) => c.list.length),
    }))
    .filter((item) => !search.value || item.chapters.length),
)
const customBanks = computed(() => props.groups.filter((b) => b.id.startsWith('local-')))
function openImport() {
  mode.value = 'upload'
}
defineExpose({ openImport })
const title = ref('')
const content = ref('')
const error = ref('')
const pending = ref(false)
const preview = shallowRef<Bank>()
const skipped = ref<SkippedFragment[]>([])
const deleteDialog = ref<HTMLDialogElement>()
const deleteTarget = shallowRef<Bank>()
const deleteError = ref('')

function askDelete(bank: Bank) {
  deleteTarget.value = bank
  deleteError.value = ''
  deleteDialog.value?.showModal()
}
async function confirmDelete() {
  if (!deleteTarget.value || pending.value) return
  pending.value = true
  deleteError.value = ''
  try {
    await props.removeBank(deleteTarget.value)
    deleteDialog.value?.close()
  } catch {
    deleteError.value = '删除失败，请检查本机存储后重试。'
  } finally {
    pending.value = false
  }
}
const editor = ref<HTMLDialogElement>(),
  editing = ref(-1),
  line = ref(''),
  editError = ref('')
const duplicates = computed(() => {
  const seen = new Set(customBanks.value.flatMap((b) => b.questions.map(fingerprint)))
  return (
    preview.value?.questions.map((q) => {
      const key = fingerprint(q),
        dup = seen.has(key)
      seen.add(key)
      return dup
    }) ?? []
  )
})
function edit(i: number) {
  editing.value = i
  line.value = exportText(preview.value!.questions[i])
  editError.value = ''
  editor.value?.showModal()
}
function replace(remove = false) {
  const b = preview.value!
  try {
    const questions = [...b.questions]
    if (remove) questions.splice(editing.value, 1)
    else {
      const parsed = parseBank(line.value, b.name, b.id)
      if (parsed.questions.length !== 1) throw Error('一次只能编辑一道题。')
      questions[editing.value] = parsed.questions[0]
    }
    // 编辑替换或移除中间题后按顺序重排 id，保证 q.id === bank.id + '-' + i，避免后续备份校验失败。
    preview.value = {
      ...b,
      questions: questions.map((q, i) => ({ ...q, id: b.id + '-' + i })),
    }
    editor.value?.close()
  } catch (e) {
    editError.value = (e as Error).message
  }
}
const example = '下列哪一项是关系型数据库？\nA. MySQL\nB. HTML\n答案：A\n解析：HTML 是标记语言。'
function fillExample() {
  content.value = example
  title.value ||= '数据库复习'
  error.value = ''
}
function parse() {
  error.value = ''
  skipped.value = []
  try {
    title.value ||= '本机导入题库'
    const result = parseBankAuto(content.value, title.value, 'local-' + Date.now())
    preview.value = result.bank
    skipped.value = result.skipped
  } catch (e) {
    error.value = (e as Error).message
  }
}
// 上传文件或完成 AI 整理后先停留在文字页，由用户核对后手动点「预览题目」再进预览页。
function updateText(text: string, name?: string) {
  content.value = text
  if (name) title.value = name
  error.value = ''
  preview.value = undefined
  skipped.value = []
}
function backToEdit() {
  preview.value = undefined
  skipped.value = []
  error.value = ''
}
async function store() {
  if (!preview.value || pending.value) return
  pending.value = true
  try {
    await props.add(preview.value)
    title.value = content.value = ''
    preview.value = undefined
    skipped.value = []
    mode.value = 'exam'
    filter.value = '自定义'
  } catch {
    error.value = '保存失败，请检查本机存储。'
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <section class="bank-screen">
    <h1>题库</h1>
    <dialog ref="deleteDialog" class="delete-dialog" aria-label="删除题库">
      <h2>删除自定义题库</h2>
      <p class="delete-desc">
        确定删除「{{ deleteTarget?.name }}」（{{ deleteTarget?.questions.length ?? 0 }} 题）吗？
      </p>
      <p class="delete-warn">
        同时删除该题库产生的答题记录、错题、收藏和包含这些题目的续答进度，删除后无法恢复。
      </p>
      <p v-if="deleteError" role="alert">{{ deleteError }}</p>
      <div class="delete-actions">
        <button :disabled="pending" @click="deleteDialog?.close()">取消</button>
        <button class="danger-btn" :disabled="pending" @click="confirmDelete">确认删除</button>
      </div>
    </dialog>
    <div class="modes">
      <button :aria-pressed="mode === 'exam'" @click="mode = 'exam'">
        <Stethoscope /><b>306<br />西医综合</b>
      </button>
      <button :aria-pressed="mode === 'upload'" @click="mode = 'upload'">
        <FilePlus2 /><b>AI 导题</b>
      </button>
    </div>
    <template v-if="mode === 'exam'">
      <div class="filters">
        <button v-for="f in filters" :key="f" :aria-pressed="filter === f" @click="filter = f">
          {{ f }}
        </button>
      </div>
      <section v-if="filter === '历年真题' && !byYear.size" class="demo-shelf">
        <h2>试做样题</h2>
        <p>源码版不附带历年试卷。可以先练习下面的样题，或导入自己的题库。</p>
        <button
          v-for="bank in banks"
          :key="bank.id"
          class="panel"
          @click="emit('start', bank.name, bank.questions)"
        >
          <span
            ><b>{{ bank.name }}</b
            ><small>{{ bank.topic }}</small></span
          >
          <span>{{ bank.questions.length }} 题 ›</span>
        </button>
        <button class="primary" @click="openImport">导入我的题库</button>
      </section>
      <YearShelf
        v-else-if="filter === '历年真题'"
        :records="records"
        @start="(name, list, options) => emit('start', name, list, options)"
      />
      <div v-else>
        <template v-if="filter === '考点顺序'">
          <input
            class="search"
            type="search"
            v-model.trim="search"
            placeholder="搜索章节、考点或题干"
            aria-label="搜索考点"
          />
          <p v-if="!filtered.length" class="source-note">没有找到匹配的章节。</p>
          <details v-for="item in filtered" :open="!!search" :key="item.subject" class="panel">
            <summary>
              <ChevronRight /><b>{{ item.subject }}</b
              ><small>{{
                item.chapters.length
                  ? search
                    ? item.chapters.length + ' 章匹配'
                    : item.chapters.length + ' 章 · ' + item.count + ' 题'
                  : '待关联'
              }}</small>
            </summary>
            <p v-if="!item.chapters.length" class="source-note">
              章节目录待导入。先做历年真题，关联考点后会保留作答记录。
            </p>
            <button
              v-for="chapter in item.chapters"
              :key="chapter.name"
              :disabled="!chapter.list.length"
              @click="emit('start', chapter.name, chapter.list)"
            >
              {{ chapter.name
              }}<small
                >{{ chapter.list.filter((q) => records[q.id]).length }} /
                {{ chapter.list.length }}</small
              ><ChevronRight />
            </button>
          </details>
        </template>
        <template v-else>
          <div class="row">
            <h2>自定义题库</h2>
            <button @click="openImport"><FilePlus2 />导入题目</button>
          </div>
          <div v-if="!customBanks.length" class="panel empty-custom">
            <FileText /><b>还没有自定义题库</b><small>通过「AI 导题」导入后，就能在这里练习。</small
            ><button class="primary" @click="openImport">去导题</button>
          </div>
          <div v-else class="banks">
            <div v-for="bank in customBanks" :key="bank.id" class="custom-row">
              <button class="bank" @click="emit('start', bank.name, bank.questions)">
                <span class="symbol"><FileText /></span>
                <span class="banktext"
                  ><b>{{ bank.name }}</b
                  ><small>{{ bank.topic }}</small></span
                >
                <span class="num"
                  >{{ bank.questions.filter((q) => records[q.id]).length }} /
                  {{ bank.questions.length }}</span
                ><ChevronRight />
              </button>
              <button
                class="delete-bank"
                :aria-label="'删除 ' + bank.name"
                title="删除题库"
                @click="askDelete(bank)"
              >
                <Trash2 />
              </button>
            </div>
            <p v-if="error" role="alert">{{ error }}</p>
          </div>
        </template>
      </div>
    </template>
    <section v-else class="panel import">
      <h2>粘贴题目</h2>
      <small>上传文件或粘贴文字后先核对下方文字，再点「预览题目」查看识别结果并导入。</small>
      <template v-if="!preview"
        ><ImportTools :content="content" @update="updateText" @loading="(v) => (pending = v)" />
        <label
          >题库名称<input v-model="title" maxlength="36" placeholder="例如 数据库期末复习"
        /></label>
        <label
          >题目内容<textarea
            :disabled="pending"
            v-model="content"
            rows="8"
            :placeholder="example"
          ></textarea>
        </label>
        <button v-if="!content && !pending" @click="fillExample">填入示例</button>
        <button class="primary" :disabled="pending" @click="parse">预览题目</button>
      </template>
      <template v-else>
        <h3>{{ preview.name }} · {{ preview.questions.length }} 题</h3>
        <p v-if="duplicates.some(Boolean)" role="status">
          有 {{ duplicates.filter(Boolean).length }} 题和本批或已有题库重复，可移除或保留。
        </p>
        <div v-if="skipped.length" class="skip-box">
          <p>
            已识别 {{ preview.questions.length }} 道题，另有 {{ skipped.length }}
            段文字未包含完整选项或答案，未转成题目。
          </p>
          <details>
            <summary>查看未识别的 {{ skipped.length }} 段原文</summary>
            <pre v-for="(item, idx) in skipped" :key="idx"
              >{{ item.issue }}
{{ item.text }}</pre>
          </details>
          <small>可以点下方「返回修改」在原文中补全这些片段，补全后再点「预览题目」。</small>
        </div>
        <div v-for="(q, i) in preview.questions" :key="q.id" class="detail">
          <div class="row">
            <small
              >第 {{ i + 1 }} 题 · {{ questionTypeLabel(q)
              }}{{ duplicates[i] ? ' · 重复' : '' }}</small
            ><button @click="edit(i)" :disabled="pending">编辑</button>
          </div>
          <b>{{ q.stem }}</b>
          <p v-for="(choice, i) in q.choices" :key="i">{{ 'ABCDEFG'[i] }}. {{ choice }}</p>
          <p>答案 {{ q.correct.map((i) => 'ABCDEFG'[i]).join('、') }}</p>
          <p>{{ q.reason }}</p>
        </div>
        <dialog ref="editor" aria-label="逐题编辑">
          <h2>编辑第 {{ editing + 1 }} 题</h2>
          <textarea aria-label="本题内容" rows="9" v-model="line"></textarea>
          <p v-if="editError" role="alert">{{ editError }}</p>
          <div class="row">
            <button @click="editor?.close()">取消</button
            ><button v-if="preview.questions.length > 1" @click="replace(true)">移除此题</button
            ><button @click="replace()">保存修改</button>
          </div>
        </dialog>
        <button :disabled="pending" @click="backToEdit">返回修改</button>
        <button class="primary" :disabled="pending" @click="store">确认导入</button>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
    </section>
  </section>
</template>
<style scoped>
.demo-shelf {
  display: grid;
  gap: 14px;
  margin: 20px 0;
}
.demo-shelf p {
  color: var(--muted);
  font-size: 14px;
}
.demo-shelf .panel {
  justify-content: space-between;
  text-align: left;
  padding: 16px;
}
.demo-shelf small {
  display: block;
  margin-top: 3px;
}

.custom-row {
  display: flex;
  gap: 10px;
  align-items: center;
}
.custom-row .bank {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.delete-bank {
  width: 44px;
  min-width: 44px;
  border-radius: 12px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--border);
}
.delete-bank:hover {
  color: #b34235;
}
.delete-dialog .delete-desc {
  font-size: 15px;
  font-weight: 600;
}
.delete-dialog .delete-warn {
  font-size: 13px;
  color: var(--muted);
  margin-top: 8px;
  line-height: 1.7;
}
.delete-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}
.delete-actions button {
  flex: 1;
  border: 1px solid var(--border);
  border-radius: 12px;
}
.danger-btn {
  background: #b34235;
  color: #fff;
  border-color: #b34235;
}
.search {
  margin: 0 0 14px;
  font-size: 15px;
  padding: 11px 15px;
}
details small {
  white-space: nowrap;
}
details {
  padding: 0 15px;
  margin: 0 0 12px;
  border-radius: 16px;
}
summary,
details button {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 58px;
  cursor: pointer;
  width: 100%;
}
summary::-webkit-details-marker {
  display: none;
}
summary svg {
  width: 18px;
  color: var(--muted);
}
details[open] summary svg {
  transform: rotate(90deg);
}
details small {
  margin-left: auto;
  font-size: 13px;
}
details button {
  border-top: 1px solid var(--border);
  text-align: left;
}
details:last-of-type {
  margin-bottom: 0;
}
.banks,
.empty-custom {
  margin-top: 12px;
}
.skip-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--gold);
  color: var(--ink);
  font-size: 13px;
  display: grid;
  gap: 8px;
}
.skip-box summary {
  cursor: pointer;
  color: var(--green);
  font-weight: 600;
}
.skip-box pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-family: inherit;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--surface);
  margin: 6px 0 0;
}
.skip-box small {
  color: var(--muted);
}
.empty-custom {
  display: grid;
  gap: 12px;
  justify-items: center;
  padding-block: 32px;
  text-align: center;
}
.empty-custom svg {
  color: var(--green);
  width: 32px;
  height: 32px;
}
</style>
