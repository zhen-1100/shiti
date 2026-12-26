<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronLeft, RotateCcw, ListChecks, BookOpen } from 'lucide-vue-next'
import type { Question } from '../quiz'
import type { SessionReport } from '../study'
import { duration, ANNUAL_SCORE_FULL } from '../study'
import { sourceTitle } from '../papers'

const props = defineProps<{
  heading: string
  report: SessionReport
  grading: 'practice' | 'exam'
}>()
const emit = defineEmits<{
  redo: [questions: Question[]]
  restart: []
  leave: []
  review: []
}>()

type Tab = 'wrong' | 'unanswered' | 'all'
const tab = ref<Tab>(
  props.report.items.some((r) => r.result === false && !r.unanswered && !r.legacy)
    ? 'wrong'
    : 'all',
)
const filtered = computed(() =>
  props.report.items.filter((item) => {
    if (tab.value === 'wrong') return !item.unanswered && !item.legacy && item.result === false
    if (tab.value === 'unanswered') return item.unanswered
    return true
  }),
)
const letters = 'ABCDEFG'
// 总分按 0.5 分一档出现，整数时不带小数点。
const scoreText = computed(() => {
  const score = props.report.annualScore ?? 0
  return Number.isInteger(score) ? String(score) : score.toFixed(1)
})
</script>

<template>
  <section class="result-view">
    <header class="result-top">
      <button class="back" aria-label="返回上一页" @click="emit('leave')">
        <ChevronLeft />返回
      </button>
      <h2>练习报告</h2>
      <span />
    </header>

    <div class="result-hero">
      <small>{{ heading }} · {{ grading === 'exam' ? '模考交卷' : '练习汇总' }}</small>
      <div class="result-rate">
        <div class="rate-group">
          <strong>{{ report.rate }}</strong><span>%</span><em>正确率</em>
        </div>
        <div v-if="report.annualScore !== undefined" class="score-group">
          <strong class="score-total">{{ scoreText }}</strong
          ><span>/{{ ANNUAL_SCORE_FULL }}分</span>
        </div>
      </div>
      <div class="result-bar"><i :style="{ width: report.rate + '%' }" /></div>
      <p>
        共 {{ report.total }} 题，答对 {{ report.correct }} 题 · 用时 {{ duration(report.seconds) }}
      </p>
    </div>

    <div class="result-metrics panel">
      <div>
        <b>{{ report.total }}</b><small>总题数</small>
      </div>
      <div>
        <b class="ok">{{ report.correct }}</b><small>答对</small>
      </div>
      <div>
        <b class="bad">{{ report.wrong }}</b><small>答错</small>
      </div>
      <div>
        <b class="muted-num">{{ report.unanswered }}</b><small>未答</small>
      </div>
    </div>

    <section v-if="report.types.length" class="panel type-stats">
      <h3>各题型正确率</h3>
      <div v-for="t in report.types" :key="t.label" class="type-row">
        <span class="type-name">{{ t.label }}（{{ t.total }}）</span>
        <div class="type-bar"><i :style="{ width: t.rate + '%' }" /></div>
        <small>{{ t.correct }}/{{ t.total }}</small>
      </div>
    </section>

    <div class="result-actions">
      <button
        v-if="report.wrongQuestions.length"
        class="primary"
        @click="emit('redo', report.wrongQuestions)"
      >
        <RotateCcw />重做错题（{{ report.wrongQuestions.length }}）
      </button>
      <button v-if="!report.wrongQuestions.length" class="primary" @click="emit('restart')">
        <RotateCcw />再练一次
      </button>
      <div class="result-secondary">
        <button @click="emit('review')"><ListChecks />逐题回看</button>
        <button v-if="report.wrongQuestions.length" @click="emit('restart')">
          <RotateCcw />再练一次
        </button>
        <button @click="emit('leave')"><BookOpen />返回题库</button>
      </div>
    </div>

    <section class="panel review-panel">
      <div class="review-tabs" role="group" aria-label="解析筛选">
        <button :aria-pressed="tab === 'wrong'" @click="tab = 'wrong'">错题</button>
        <button :aria-pressed="tab === 'unanswered'" @click="tab = 'unanswered'">未答</button>
        <button :aria-pressed="tab === 'all'" @click="tab = 'all'">全部</button>
      </div>
      <p v-if="!filtered.length" class="review-empty">这一分类下没有题目。</p>
      <article v-for="(item, i) in filtered" :key="item.q.id" class="review-card">
        <small class="review-meta">
          {{ sourceTitle(item.q) }} · 列表第 {{ report.items.indexOf(item) + 1 }} 题（{{ i + 1 }}/{{
            filtered.length
          }}）
          <span v-if="item.unanswered" class="tag-blank">未答</span>
          <span v-else-if="item.result" class="tag-ok">正确</span>
          <span v-else class="tag-bad">错误</span>
        </small>
        <p v-if="item.q.context" class="review-context">{{ item.q.context }}</p>
        <h4>{{ item.q.stem }}</h4>
        <ul class="review-options">
          <li
            v-for="(choice, c) in item.q.choices"
            :key="c"
            :class="{
              'opt-right': item.q.correct.includes(c),
              'opt-wrong': !item.q.correct.includes(c) && item.picks.includes(c),
            }"
          >
            <b>{{ letters[c] }}.</b> {{ choice }}
            <em v-if="item.picks.includes(c)">你的选择</em>
          </li>
        </ul>
        <p class="review-answer">
          <b>参考答案：{{ item.q.correct.map((c) => letters[c]).join('、') }}</b>
          <span v-if="item.picks.length">
            · 你的答案：{{ item.picks.map((c) => letters[c]).join('、') }}</span
          >
        </p>
        <p class="review-reason">{{ item.q.examNote || item.q.guide || item.q.reason }}</p>
      </article>
    </section>
  </section>
</template>

<style scoped>
.result-view {
  display: grid;
  gap: 14px;
  padding-bottom: 24px;
}
.result-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.result-top .back {
  justify-content: flex-start;
  font-size: 15px;
  color: var(--green);
}
.result-top h2 {
  font-size: 19px;
}
.result-top span {
  width: 64px;
}
.result-hero {
  background: var(--deck-grad);
  color: #fff;
  border-radius: 20px;
  padding: 22px 20px;
}
.result-hero small {
  color: var(--deck-muted);
}
.result-rate {
  container-type: inline-size;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: clamp(3px, 1.3vw, 6px);
  margin: 12px 0 14px;
}
.rate-group,
.score-group {
  display: flex;
  align-items: baseline;
  gap: clamp(3px, 1.3vw, 6px);
  white-space: nowrap;
}
.rate-group {
  margin-right: auto;
}
.result-rate strong {
  /* 三位数总分（如 272.5）也要和正确率排在同一行，按卡片可用宽度缩放，给不同系统字体留出余量 */
  font-size: clamp(22px, 7vw, 54px);
  font-size: clamp(22px, 9.5cqw, 54px);
  line-height: 1;
}
.result-rate span {
  font-size: clamp(12px, 3.4vw, 20px);
  font-size: clamp(12px, 4.5cqw, 20px);
}
.result-rate em {
  font-style: normal;
  font-size: clamp(11px, 3vw, 14px);
  font-size: clamp(11px, 3.6cqw, 14px);
  margin-left: clamp(3px, 1.2vw, 8px);
  color: var(--deck-muted);
}
.result-bar {
  height: 8px;
  border-radius: 6px;
  background: #ffffff2b;
  overflow: hidden;
}
.result-bar i {
  display: block;
  height: 100%;
  background: var(--bar-fill);
  border-radius: 6px;
}
.result-hero p {
  margin-top: 12px;
  font-size: 13px;
  color: var(--deck-muted);
}
.result-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  text-align: center;
  padding: 14px 8px;
}
.result-metrics b {
  display: block;
  font-size: 24px;
  color: var(--ink);
}
.result-metrics small {
  font-size: 12px;
}
.result-metrics .ok {
  color: var(--green);
}
.result-metrics .bad {
  color: #c04b3d;
}
.dark .result-metrics .bad {
  color: #ff9e8f;
}
.muted-num {
  color: var(--muted);
}
.type-stats h3 {
  font-size: 16px;
  margin-bottom: 12px;
}
.type-row {
  display: grid;
  grid-template-columns: 116px 1fr 42px;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}
.type-name {
  font-size: 13px;
  color: var(--ink);
}
.type-bar {
  height: 8px;
  background: var(--light);
  border-radius: 6px;
  overflow: hidden;
}
.type-bar i {
  display: block;
  height: 100%;
  background: var(--green);
  border-radius: 6px;
}
.type-row small {
  text-align: right;
  font-size: 12px;
}
.result-actions {
  display: grid;
  gap: 10px;
}
.result-actions > .primary {
  width: 100%;
}
.result-secondary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.result-secondary button {
  font-size: 13px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--green);
  border-radius: 12px;
  min-height: 44px;
  padding: 4px 6px;
  gap: 4px;
}
.result-secondary svg {
  width: 16px;
}
.review-panel {
  display: grid;
  gap: 12px;
}
.review-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  background: var(--light);
  border-radius: 12px;
  padding: 3px;
}
.review-tabs button {
  min-height: 36px;
  font-size: 14px;
  border-radius: 10px;
  color: var(--muted);
}
.review-tabs button[aria-pressed='true'] {
  background: var(--surface);
  color: var(--green);
  font-weight: 650;
}
.review-empty {
  text-align: center;
  color: var(--muted);
  padding: 20px 0;
  font-size: 14px;
}
.review-card {
  border-top: 1px solid var(--border);
  padding-top: 14px;
  overflow-wrap: anywhere;
}
.review-meta {
  font-size: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.review-meta span {
  padding: 0 6px;
  border-radius: 4px;
}
.tag-ok {
  background: var(--light);
  color: var(--green);
}
.tag-bad {
  background: #fbe9e5;
  color: #a93728;
}
.tag-blank {
  background: var(--soft);
  color: var(--muted);
}
.review-context {
  margin-top: 8px;
  font-size: 13px;
  color: var(--muted);
  white-space: pre-line;
}
.review-card h4 {
  font-size: 16px;
  line-height: 1.65;
  margin: 8px 0 10px;
  white-space: pre-line;
}
.review-options {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 6px;
}
.review-options li {
  font-size: 14px;
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
}
.review-options li em {
  margin-left: auto;
  font-size: 12px;
  font-style: normal;
}
.review-options li.opt-right {
  background: var(--light);
  border-color: var(--green);
  color: var(--green);
}
.review-options li.opt-right em {
  color: inherit;
  opacity: 0.85;
}
.review-options li.opt-wrong {
  background: #fbe9e5;
  border-color: #d98c7d;
  color: #a93728;
}
.review-options li.opt-wrong em {
  color: inherit;
}
.dark .tag-bad {
  background: #492a28;
  color: #ffb5a8;
}
.dark .review-options li.opt-wrong {
  background: #492a28;
  border-color: #b8766c;
  color: #ffb5a8;
}
.review-answer {
  font-size: 14px;
  margin-top: 10px;
  color: var(--ink);
}
.review-reason {
  font-size: 13px;
  line-height: 1.75;
  color: var(--muted);
  margin-top: 6px;
  white-space: pre-line;
}
</style>
