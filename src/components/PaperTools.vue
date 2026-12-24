<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Bookmark, ChevronLeft, ChevronRight, X } from 'lucide-vue-next'
import type { Question } from '../quiz'
import type { GradingMode, PageState } from '../study'

const props = defineProps<{
  list: Question[]
  heading: string
  index: number
  marked: boolean
  busy: boolean
  reading: boolean
  grading: GradingMode
  reviewOnly: boolean
  legacy: number
  pages: Record<string, PageState>
}>()
const emit = defineEmits<{
  leave: []
  mark: []
  jump: [number]
  mode: []
  grading: [mode: GradingMode]
  submit: []
  report: []
}>()

const cardDialog = ref<HTMLDialogElement>()
const confirming = ref(false)

const showGrades = computed(
  () => props.reviewOnly || (!props.reading && props.grading === 'practice'),
)
const selectedTotal = computed(
  () =>
    props.legacy +
    props.list.filter((q, i) => i >= props.legacy && props.pages[q.id]?.picks.length).length,
)
const unconfirmedCount = computed(
  () =>
    props.list.filter((q, i) => {
      if (i < props.legacy) return false
      const state = props.pages[q.id]
      return (!state || state.result === null) && !!state?.picks.length
    }).length,
)
const gradedTotal = computed(
  () =>
    props.legacy +
    props.list.filter(
      (q, i) => i >= props.legacy && props.pages[q.id] && props.pages[q.id].result !== null,
    ).length,
)
const unansweredCount = computed(
  () =>
    props.list.filter((q, i) => {
      if (i < props.legacy) return false
      return !props.pages[q.id]?.picks.length
    }).length,
)

function status(q: Question, i: number) {
  if (props.reading) return '背题'
  if (i < props.legacy) return '已答'
  const state = props.pages[q.id]
  const chosen = state?.picks.length ?? 0
  if (props.reviewOnly) {
    if (state?.result) return '正确'
    return chosen ? '错误' : '未答'
  }
  if (showGrades.value && state && state.result !== null)
    return state.result ? '正确' : chosen ? '错误' : '未答'
  return chosen ? '已选' : '未答'
}

function openCard() {
  confirming.value = false
  if (cardDialog.value?.open) return
  cardDialog.value?.showModal()
  nextTick(() => {
    cardDialog.value?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'center' })
  })
}
function goTo(i: number) {
  confirming.value = false
  cardDialog.value?.close()
  emit('jump', i)
}
function confirmSubmit() {
  cardDialog.value?.close()
  confirming.value = false
  emit('submit')
}
watch(
  () => props.list,
  () => {
    confirming.value = false
    cardDialog.value?.close()
  },
)
defineExpose({ openCard })
</script>

<template>
  <div class="paper-top">
    <button
      class="back"
      aria-label="退出练习"
      title="退出练习"
      :disabled="busy"
      @click="emit('leave')"
    >
      <ChevronLeft />
    </button>
    <div class="mode-switch" role="group" aria-label="练习模式">
      <button
        :aria-pressed="!reading && !reviewOnly"
        :disabled="busy || reviewOnly"
        @click="reading && emit('mode')"
      >
        答题
      </button>
      <button
        :aria-pressed="reading"
        :disabled="busy || reviewOnly"
        @click="!reading && emit('mode')"
      >
        背题
      </button>
    </div>
    <button
      class="bookmark-btn"
      aria-label="收藏本题"
      :aria-pressed="marked"
      :disabled="busy"
      @click="emit('mark')"
    >
      <Bookmark :fill="marked ? 'currentColor' : 'none'" />
    </button>
  </div>

  <div class="paper-sub">
    <span class="paper-heading" :title="heading">{{ heading }}</span>
    <div class="paper-pager">
      <button aria-label="前一题" :disabled="busy || !index" @click="emit('jump', index - 1)">
        <ChevronLeft />
      </button>
      <b>{{ index + 1 }} / {{ list.length }}</b>
      <button
        aria-label="后一题"
        :disabled="busy || index === list.length - 1"
        @click="emit('jump', index + 1)"
      >
        <ChevronRight />
      </button>
    </div>
  </div>

  <div v-if="!reading && !reviewOnly" class="grading-bar" role="group" aria-label="判分方式">
    <button
      :aria-pressed="grading === 'practice'"
      :disabled="busy"
      @click="emit('grading', 'practice')"
    >
      练习
    </button>
    <button :aria-pressed="grading === 'exam'" :disabled="busy" @click="emit('grading', 'exam')">
      模考
    </button>
    <small>{{ grading === 'exam' ? '交卷后统一出答案' : '确认后即时出解析' }}</small>
  </div>
  <button v-if="reviewOnly" class="review-banner" @click="emit('report')">
    正在回顾解析 · 返回成绩报告
  </button>

  <dialog
    ref="cardDialog"
    class="paper-dialog"
    aria-label="答题卡"
    @cancel="confirming = false"
    @close="confirming = false"
  >
    <div class="dialog-head">
      <h2>{{ confirming ? '确认交卷？' : '答题卡' }}</h2>
      <button aria-label="关闭答题卡" @click="cardDialog?.close()"><X /></button>
    </div>

    <template v-if="!confirming">
      <p class="legend-line">
        <template v-if="reading">背题模式 · 共 {{ list.length }} 题，显示答案不计分</template>
        <template v-else-if="showGrades">
          已答 {{ gradedTotal }} / {{ list.length }} · <span class="good">正确</span>
          <span class="miss">错误</span>
          <template v-if="!reviewOnly"><span class="pick">已选未交</span></template>
          <span class="blank">未答</span>
        </template>
        <template v-else>
          已选 <b>{{ selectedTotal }}</b> / {{ list.length }} · 未答 {{ unansweredCount }} ·
          <span class="pick">已选</span> <span class="blank">未答</span>
        </template>
      </p>
      <div class="answer-grid">
        <button
          v-for="(item, i) in list"
          :key="item.id"
          :disabled="busy"
          :aria-label="'第 ' + (i + 1) + ' 题，' + status(item, i)"
          :aria-current="i === index ? 'step' : undefined"
          :data-state="status(item, i)"
          @click="goTo(i)"
        >
          {{ i + 1 }}
        </button>
      </div>
      <p class="card-tip">
        {{
          reading
            ? '点击题号跳转查看'
            : grading === 'exam' && !reviewOnly
              ? '模考中可任意改选，点下方「交卷」统一判分。'
              : '点击题号跳转；交卷会汇总本次练习并生成成绩报告。'
        }}
      </p>
      <div class="dialog-actions">
        <button :disabled="busy" @click="cardDialog?.close()">关闭</button>
        <button
          v-if="!reading && !reviewOnly"
          class="primary"
          :disabled="busy"
          @click="confirming = true"
        >
          交卷
        </button>
      </div>
    </template>

    <template v-else>
      <p class="confirm-text">
        <template v-if="grading === 'exam'">
          共 {{ list.length }} 题，已选 {{ selectedTotal }} 题，未答
          {{ unansweredCount }} 题。交卷后统一判分并计入学习记录，<b>未作答的题不会进入错题本</b>。
        </template>
        <template v-else>
          已判分 {{ list.length - unconfirmedCount - unansweredCount }} 题，另有
          {{ unconfirmedCount }} 题已选未确认、{{
            unansweredCount
          }}
          题未答。交卷后会把已选题统一判分并生成成绩报告，未作答题不计入错题本。
        </template>
      </p>
      <p v-if="unansweredCount" class="confirm-hint">
        还有 {{ unansweredCount }} 题未作答，也可以继续答题。
      </p>
      <div class="dialog-actions">
        <button :disabled="busy" @click="confirming = false">继续答题</button>
        <button class="primary" :disabled="busy" @click="confirmSubmit">
          {{ busy ? '正在判分…' : '确认交卷' }}
        </button>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
.dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.dialog-head h2 {
  margin: 0;
}
.legend-line {
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 12px;
  line-height: 2.1;
}
.legend-line span {
  display: inline-block;
  padding: 0 6px;
  border-radius: 5px;
  margin-right: 2px;
  font-size: 12px;
}
.answer-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  max-height: 44dvh;
  overflow-y: auto;
  padding: 2px;
}
.answer-grid button {
  min-width: 0;
  min-height: 42px;
  border-radius: 10px;
  border: 1px solid var(--border);
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.answer-grid button[aria-current='step'] {
  outline: 2px solid var(--green);
  outline-offset: 1px;
  font-weight: 700;
}
.good,
.answer-grid [data-state='正确'] {
  background: var(--btn);
  color: #fff;
}
.miss,
.answer-grid [data-state='错误'] {
  background: #fbe9e5;
  color: #a93728;
}
.pick,
.answer-grid [data-state='已选'] {
  background: var(--light);
  color: var(--green);
}
.blank,
.answer-grid [data-state='未答'] {
  background: var(--soft);
  color: var(--muted);
}
.dark .miss,
.dark .answer-grid [data-state='错误'] {
  background: #492a28;
  color: #ffb5a8;
}
.card-tip,
.confirm-text,
.confirm-hint {
  font-size: 14px;
  line-height: 1.7;
  margin-top: 14px;
}
.confirm-hint {
  color: var(--amber);
}
.dialog-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}
.dialog-actions > button {
  flex: 1;
  border: 1px solid var(--border);
  border-radius: 12px;
  font-size: 15px;
}
.dialog-actions > button.primary {
  background: var(--btn);
  color: #fff;
  border-color: var(--btn);
}
</style>
