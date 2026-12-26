<script setup lang="ts">
import { scopeError } from '../tutor/scope'
import { web } from '../web'
import Passages from './Passages.vue'
import { loadChat, writeChat } from '../learning'
import { currentUser } from '../auth/session'
import { avatarIcons } from '../auth/avatar'
import { examBanks } from '../papers'
import { computed, ref, onUnmounted, nextTick } from 'vue'
import { X, SendHorizontal, MessageCircle, Square, Trash2, ChevronRight } from 'lucide-vue-next'
import { connected, settings, type ChatTurn } from '../model'
import type { Question } from '../quiz'
import { sourceTitle } from '../papers'
import { renderMarkdown } from '../tutor/markdown'
import aiLogo from '../assets/shiti-logo.svg'
import ApiDialog from './ApiDialog.vue'

const useBooks = ref(false)
const props = withDefaults(defineProps<{ q?: Question; picks?: number[]; revealed?: boolean }>(), {
  picks: () => [],
})
const free = ref(!props.q)
const loading = ref(false)
const chat = ref<HTMLDialogElement>()
const chatOpen = ref(false)
const api = ref<InstanceType<typeof ApiDialog>>()
const log = ref<HTMLDivElement>()
const history = ref<ChatTurn[]>([])
const pending = ref(false)
const question = ref('')
const error = ref('')
const partial = ref('')
const key = computed(() =>
  free.value || !props.q ? 'general' : props.q.id + (props.revealed ? '/review' : '/hint'),
)
async function switchMode() {
  if (pending.value || loading.value) return
  free.value = !free.value
  loaded = false
  history.value = []
  question.value = ''
  error.value = ''
  useBooks.value = false
  await open()
}
let loaded = false
let job: AbortController | undefined

const poolById = new Map<string, Question>(
  examBanks.flatMap((b) => b.questions).map((q) => [q.id, q]),
)
function turnSources(turn: ChatTurn): Question[] {
  const list: Question[] = []
  for (const id of turn.sources ?? []) {
    const q = poolById.get(id)
    if (q) list.push(q)
  }
  return list
}

async function scrollBottom(smooth = false) {
  await nextTick()
  if (!log.value) return
  log.value.scrollTo({ top: log.value.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
}

async function open() {
  chatOpen.value = true
  if (!chat.value?.open) chat.value?.showModal()
  void scrollBottom()
  if (loaded || loading.value) return
  loading.value = true
  try {
    const row = await loadChat(key.value)
    if (row) {
      const list: ChatTurn[] = row.history.map((t) => ({ ...t }))
      // 兼容旧版整段共用 sources 的记录：补挂到最后一条 AI 回复上。
      if (row.sources?.length && !list.some((t) => t.sources?.length)) {
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i].role === 'assistant') {
            list[i] = { ...list[i], sources: row.sources }
            break
          }
        }
      }
      history.value = list
    }
    loaded = true
    void scrollBottom()
  } catch {
    error.value = '未能读取本机对话。'
  } finally {
    loading.value = false
  }
}

async function persist() {
  try {
    await writeChat(key.value, history.value)
  } catch {
    error.value = '对话未能保存到本机。'
  }
}

// 结束生成时保留已经收到的部分，绝不直接清空丢弃。
function finishPartial(note?: string) {
  const tail = partial.value.trim()
  partial.value = ''
  if (tail) {
    history.value.push({
      role: 'assistant',
      content: tail + (note ? '\n\n' + note : ''),
    })
    history.value = history.value.slice(-20)
    void persist()
  }
}

function stopGeneration() {
  if (!pending.value) return
  finishPartial('（已停止生成）')
  job?.abort()
  job = undefined
  pending.value = false
}

function onDialogClose() {
  chatOpen.value = false
  useBooks.value = false
  stopGeneration()
}
onUnmounted(() => {
  stopGeneration()
})

function clear() {
  if (pending.value) stopGeneration()
  history.value = []
  error.value = ''
  partial.value = ''
  void persist()
}

async function ask(value: string) {
  value = value.trim()
  if (!value || pending.value || loading.value) return
  const refusal = scopeError(value, history.value, free.value ? undefined : props.q)
  if (refusal) {
    error.value = refusal
    return
  }
  if (free.value && useBooks.value && Array.from(value).length < 2) {
    error.value = '检索教材请至少输入两个字。'
    return
  }
  if (free.value && !connected.value && !useBooks.value) {
    error.value = web
      ? '普通问答需要接入 API，也可以勾选「查教材」在本机检索。'
      : '自由提问需要先接入 API。'
    return
  }
  pending.value = true
  const current = (job = new AbortController())
  error.value = ''
  question.value = ''
  history.value.push({ role: 'user', content: value })
  await persist()
  void scrollBottom(true)

  const online = connected.value
  try {
    const { tutor, freeChat } = await import('../tutor')
    if (current.signal.aborted) return
    const render = (chunk: string) => {
      if (job === current) {
        partial.value = chunk
        void scrollBottom()
      }
    }
    const result =
      free.value || !props.q
        ? await freeChat(
            value,
            history.value.slice(0, -1),
            web && useBooks.value,
            online,
            current.signal,
            render,
          )
        : await tutor(
            {
              q: props.q,
              picks: props.picks,
              revealed: props.revealed,
              online,
              useBooks: web && props.revealed && useBooks.value,
              history: history.value.slice(0, -1),
              ask: value,
            },
            current.signal,
            render,
          )
    if (current.signal.aborted) return
    partial.value = ''
    history.value.push({
      role: 'assistant',
      content: result.reply,
      ...(result.passages.length ? { passages: result.passages } : {}),
      ...(result.sources.length ? { sources: result.sources.map((q) => q.id) } : {}),
    })
    history.value = history.value.slice(-20)
    await persist()
    void scrollBottom(true)
  } catch (e) {
    if (!current.signal.aborted) {
      finishPartial('（以上为本段已生成内容）')
      error.value = (e as Error).message || '暂时无法回答，请重试。'
    }
  } finally {
    if (job === current) {
      pending.value = false
      job = undefined
      partial.value = ''
      void scrollBottom(true)
    }
  }
}

const presetQuestions = () => [
  {
    label: props.revealed ? '讲解考点' : '给个提示',
    text: props.revealed ? '讲讲这道题的易错点' : '给我一个提示',
  },
  ...(props.revealed ? [{ label: '分析错因', text: '分析我的错因和选项' }] : []),
  ...(props.q?.year ? [{ label: '找相似题', text: '找相似题' }] : []),
]
</script>

<template>
  <button class="ask-fab" aria-label="问拾题" title="问拾题" @click="open">
    <MessageCircle />
  </button>

  <dialog
    class="chat-dialog"
    ref="chat"
    :aria-label="free ? '自由提问' : '本题答疑'"
    @close="onDialogClose"
  >
    <header class="chat-head">
      <div class="chat-title">
        <b>问拾题</b>
        <small>{{
          free ? '自由提问' : revealed ? '题后讲解 · 可看参考答案' : '答前提示 · 不直接泄底'
        }}</small>
      </div>
      <button class="model-pill" :disabled="pending" title="配置模型接口" @click="api?.open()">
        {{ connected ? settings.model : '接入 API' }}
      </button>
      <button
        class="icon-btn"
        :aria-label="free ? '清空自由对话' : '清空本题对话'"
        title="清空对话"
        :disabled="!history.length && !partial"
        @click="clear"
      >
        <Trash2 />
      </button>
      <button class="icon-btn" aria-label="关闭答疑" @click="chat?.close()"><X /></button>
    </header>

    <div>
      <button v-if="props.q" class="mode-link" :disabled="pending || loading" @click="switchMode">
        {{ free ? '返回本题答疑' : '切换到自由提问' }}
      </button>
      <details v-if="q && !free" class="topic-bar">
        <summary>
          <span>{{ sourceTitle(q) }}</span>
          <small>查看本题题干</small>
        </summary>
        <p>{{ q.context }} {{ q.stem }}</p>
      </details>
    </div>

    <div ref="log" class="messages">
      <div class="msg-row ai-row">
        <span class="msg-avatar ai-avatar"><img :src="aiLogo" alt="" /></span>
        <div class="msg-body">
          <div class="bubble markdown welcome-bubble">
            你好，我是拾题。{{
              free
                ? web
                  ? '我只解答医学考研题目和教材知识。勾选「查教材」可检索本机教材，例如「心动周期有哪些阶段？」'
                  : '我只解答医学考研题目和教材知识。'
                : revealed
                  ? '可以给你讲解考点、分析错因或找相似题。'
                  : '提交答案前，我可以先帮你梳理思路、给个提示。'
            }}
          </div>
        </div>
      </div>

      <template v-for="(turn, i) in history" :key="i">
        <div class="msg-row" :class="turn.role === 'assistant' ? 'ai-row' : 'user-row'">
          <span v-if="turn.role === 'assistant'" class="msg-avatar ai-avatar">
            <img :src="aiLogo" alt="" />
          </span>
          <div class="msg-body">
            <div
              v-if="turn.role === 'assistant'"
              class="bubble markdown assistant"
              v-html="renderMarkdown(turn.content)"
            />
            <div v-else class="bubble user-bubble">{{ turn.content }}</div>

            <Passages v-if="web && turn.passages?.length" :items="turn.passages" />
            <div v-if="turn.role === 'assistant' && turnSources(turn).length" class="related-list">
              <small>本机检索 · 相关真题</small>
              <details v-for="item in turnSources(turn)" :key="item.id">
                <summary>
                  {{ sourceTitle(item) }} · {{ item.stem.slice(0, 16) }}…<ChevronRight />
                </summary>
                <p>{{ item.context }} {{ item.stem }}</p>
                <div v-for="(c, idx) in item.choices" :key="idx" class="related-choice">
                  {{ 'ABCDE'[idx] }}. {{ c }}
                </div>
                <details>
                  <summary>核对答案</summary>
                  <p>
                    {{ item.correct.map((n) => 'ABCDE'[n]).join('、') }} ·
                    {{ item.examNote || item.guide || item.reason }}
                  </p>
                </details>
              </details>
            </div>
          </div>
          <span v-if="turn.role === 'user'" class="msg-avatar user-avatar">
            <img v-if="currentUser?.avatarImage" :src="currentUser.avatarImage" alt="" />
            <component v-else :is="avatarIcons[currentUser?.avatar ?? 0]" />
          </span>
        </div>
      </template>

      <div v-if="partial" class="msg-row ai-row">
        <span class="msg-avatar ai-avatar"><img :src="aiLogo" alt="" /></span>
        <div class="msg-body">
          <div class="bubble markdown assistant streaming" v-html="renderMarkdown(partial)" />
        </div>
      </div>
      <div v-else-if="pending" class="msg-row ai-row">
        <span class="msg-avatar ai-avatar"><img :src="aiLogo" alt="" /></span>
        <div class="msg-body"><div class="bubble typing">正在思考…</div></div>
      </div>
    </div>

    <footer class="chat-foot">
      <label v-if="web && (free || revealed)" style="font-size: 13px; display: block; padding: 5px">
        <input
          style="display: inline; width: 16px; height: 16px"
          type="checkbox"
          v-model="useBooks"
          :disabled="pending"
        />
        查教材
        {{ connected ? '（会向当前模型发送相关段落）' : '（本机检索）' }}
      </label>
      <div v-if="!free" class="prompts">
        <button
          v-for="item in presetQuestions()"
          :key="item.label"
          :disabled="pending"
          @click="ask(item.text)"
        >
          {{ item.label }}
        </button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <form class="composer" @submit.prevent="ask(question)">
        <input
          aria-label="追问"
          v-model="question"
          maxlength="600"
          :placeholder="
            free
              ? '输入医学考研题目或知识点…'
              : connected
                ? '关于这道题，我想问…'
                : '接入 API 后可自由追问；也可点上方快捷提问'
          "
        />
        <button
          v-if="pending"
          type="button"
          class="send-btn stop-btn"
          aria-label="停止生成"
          @click="stopGeneration"
        >
          <Square />
        </button>
        <button
          v-else
          type="submit"
          class="send-btn"
          aria-label="发送问题"
          :disabled="loading || !question.trim()"
        >
          <SendHorizontal />
        </button>
      </form>
      <small class="privacy-note">
        {{
          free
            ? connected
              ? '问题和最近三轮对话会发往 ' + settings.model + '。'
              : web
                ? '普通问答需接入 API。勾选后可离线查看教材原文。'
                : '请先接入 API。'
            : connected
              ? '在线问答会将本题、选项及最近三轮对话发往 ' +
                settings.model +
                '，Key 仅保存在本机当前账号中。'
              : '本机离线答疑免费可用；自由追问请点右上角「接入 API」。'
        }}
      </small>
    </footer>
  </dialog>
  <ApiDialog v-if="chatOpen" ref="api" />
</template>

<style scoped>
.ask-fab {
  position: fixed;
  right: max(16px, calc((100vw - 760px) / 2 + 20px));
  bottom: calc(86px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  width: 52px;
  height: 52px;
  min-width: 52px;
  min-height: 52px;
  border-radius: 50%;
  background: var(--btn);
  color: #fff;
  box-shadow: 0 8px 22px #104c4342;
  z-index: 7;
}
.ask-fab svg {
  width: 24px;
  height: 24px;
}
.ask-fab:not(:disabled):active {
  transform: scale(0.96);
}

.chat-dialog[open] {
  width: min(560px, 96vw);
  height: min(820px, 92dvh);
  max-height: 92dvh;
  padding: 0;
  overflow: hidden;
  border-radius: 20px;
  background: var(--soft);
  color: var(--ink);
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
}
.chat-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 12px 12px 16px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}
.chat-title {
  display: grid;
  margin-right: auto;
  min-width: 0;
}
.chat-title b {
  font-size: 17px;
}
.chat-title small {
  font-size: 11px;
}
.model-pill {
  font-size: 12px;
  max-width: 34%;
  min-height: 32px;
  padding: 0 9px;
  border-radius: 16px;
  background: var(--light);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  display: block;
}
.icon-btn {
  min-width: 36px;
  width: 36px;
  min-height: 36px;
}
.icon-btn svg {
  width: 19px;
}
.mode-link {
  background: var(--light);
  color: var(--ink);
  min-height: 32px;
  font-size: 13px;
  margin: 6px 12px;
  border-radius: 16px;
  padding: 0 12px;
}
.topic-bar {
  background: var(--surface);
  padding: 0 16px 8px;
  font-size: 13px;
  border-bottom: 1px solid var(--border);
}
.topic-bar summary {
  cursor: pointer;
  color: var(--muted);
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 30px;
}
.topic-bar summary small {
  font-size: 11px;
}
.topic-bar p {
  font-size: 13px;
  line-height: 1.7;
  padding-top: 6px;
  color: var(--ink);
  white-space: pre-line;
}

.messages {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 14px 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.msg-row {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
}
.msg-row.user-row {
  justify-content: flex-end;
}
.msg-avatar {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.ai-avatar {
  background: var(--btn);
}
.ai-avatar img {
  width: 100%;
  height: 100%;
  display: block;
}
.user-avatar {
  background: var(--light);
  color: var(--green);
}
.user-avatar svg {
  width: 21px;
}
.user-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.msg-body {
  max-width: calc(100% - 45px);
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.user-row .msg-body {
  align-items: flex-end;
}
.bubble {
  padding: 10px 13px;
  border-radius: 14px;
  font-size: 15px;
  line-height: 1.75;
  overflow-wrap: anywhere;
  text-align: left;
  box-shadow: 0 1px 2px #0f2d2410;
}
.welcome-bubble,
.bubble.assistant {
  background: var(--surface);
  color: var(--ink);
  border-top-left-radius: 4px;
}
.user-bubble {
  background: var(--bubble-bg);
  color: var(--bubble-ink);
  border-top-right-radius: 4px;
  white-space: pre-wrap;
}
.bubble :deep(h3),
.bubble :deep(h4) {
  margin: 10px 0 6px;
  line-height: 1.5;
  color: var(--green);
}
.bubble :deep(h3) {
  font-size: 16px;
}
.bubble :deep(h4) {
  font-size: 15px;
}
.bubble :deep(p) {
  margin: 6px 0;
}
.bubble :deep(ul),
.bubble :deep(ol) {
  padding-left: 20px;
  margin: 6px 0;
}
.bubble :deep(li) {
  margin: 3px 0;
}
.bubble :deep(strong) {
  font-weight: 700;
  color: var(--ink);
}
.bubble :deep(code) {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 13px;
  background: var(--light);
  padding: 1px 5px;
  border-radius: 4px;
}
.bubble :deep(pre) {
  background: #12241e;
  color: #e6f6ef;
  padding: 10px;
  border-radius: 10px;
  overflow-x: auto;
  margin: 8px 0;
}
.bubble :deep(pre code) {
  background: transparent;
  color: inherit;
  padding: 0;
}
.bubble :deep(blockquote) {
  margin: 6px 0;
  padding: 4px 10px;
  border-left: 3px solid var(--green);
  background: var(--light);
  border-radius: 0 8px 8px 0;
}
.bubble :deep(hr) {
  border: 0;
  border-top: 1px solid var(--border);
  margin: 10px 0;
}
.streaming :deep(p:last-child)::after {
  content: '▍';
  color: var(--green);
  animation: blink 1s infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.typing {
  color: var(--muted);
}

.related-list {
  margin-top: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 8px 12px;
  width: 100%;
  font-size: 13px;
}
.related-list > small {
  font-size: 12px;
}
.related-list details {
  border-top: 1px solid var(--border);
  margin-top: 6px;
  padding-top: 4px;
}
.related-list summary {
  cursor: pointer;
  color: var(--green);
  padding: 6px 0;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.related-list summary svg {
  width: 15px;
  flex-shrink: 0;
}
.related-list p,
.related-choice {
  padding: 4px 0;
  line-height: 1.6;
}

.chat-foot {
  background: var(--surface);
  border-top: 1px solid var(--border);
  padding: 8px 12px calc(10px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
}
.prompts {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 4px;
}
.prompts button {
  flex-shrink: 0;
  font-size: 12px;
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 15px;
  color: var(--green);
}
.chat-foot [role='alert'] {
  font-size: 12px;
  margin: 4px 0;
}
.composer {
  display: flex;
  align-items: center;
  gap: 8px;
}
.composer input {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 10px 12px;
  border-radius: 22px;
  font-size: 14px;
}
.send-btn {
  width: 42px;
  min-width: 42px;
  height: 42px;
  min-height: 42px;
  border-radius: 50%;
  background: var(--btn);
  color: #fff;
}
.send-btn:disabled {
  opacity: 0.45;
}
.stop-btn {
  background: #b34235;
}
.privacy-note {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  color: var(--muted);
  line-height: 1.4;
}
</style>
