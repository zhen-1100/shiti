<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { web } from '../web'
const Library =
  import.meta.env.MODE === 'web'
    ? defineAsyncComponent(() => import('../components/Library.vue'))
    : undefined
import {
  CalendarDays,
  ChevronRight,
  CornerDownLeft,
  Moon,
  Sun,
  BellRing,
  ArrowRight,
  ChevronDown,
} from 'lucide-vue-next'
import StudyCalendar from '../components/StudyCalendar.vue'
import type { Question, RecordEntry } from '../quiz'
import { daysUntil, duration, streak, recommend, type Draft } from '../study'
import type { StartOptions } from '../usePractice'

const props = withDefaults(
  defineProps<{
    today: string
    target: string
    dark: boolean
    records: Record<string, RecordEntry>
    days: Record<string, string[]>
    totals: { attempts: number; passes: number }
    draft?: Draft
    wrong: Question[]
    questions: Question[]
    yesterdayWrong?: Question[]
  }>(),
  { yesterdayWrong: () => [] },
)
defineEmits<{
  theme: []
  setDate: []
  resume: []
  start: [title: string, list: Question[], options?: StartOptions]
  browse: []
}>()
const remaining = computed(() => daysUntil(props.today, props.target))
const stamp = computed(() =>
  new Date(props.today + 'T12:00:00')
    .toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    })
    .replace('日周', '日 周'),
)
const chain = computed(() => streak(props.today, props.days))
const recommended = computed(() => recommend(props.questions, props.records))
const focusCount = computed(
  () => recommended.value.filter((q) => props.records[q.id]?.lastCorrect === false).length,
)
</script>
<template>
  <div class="home">
    <div class="countdown">
      <button class="choose-date" @click="$emit('setDate')" aria-label="设置考研日期">
        <span>{{ remaining < 0 ? '考研日期已过' : '距离考研' }} <ChevronDown :size="15" /></span>
        <span v-if="!target || remaining < 0" class="setdate"
          ><CalendarDays />{{ target ? '重新设置日期' : '设置考试日期' }}</span
        >
        <span v-else class="number"
          ><strong>{{ remaining }}</strong> 天</span
        >
      </button>
      <small>{{ stamp }}</small>
      <button class="theme" :aria-label="dark ? '切换浅色' : '切换深色'" @click="$emit('theme')">
        <Sun v-if="dark" /><Moon v-else />
      </button>
      <svg class="land" viewBox="0 0 340 188" aria-hidden="true">
        <circle cx="202" cy="52" r="23" fill="#f0c17a" />
        <path
          fill="var(--hill-1)"
          d="M0 178L74 118L114 112L173 66L207 95L261 57L292 77L340 48V188H0Z"
        />
        <path fill="var(--hill-2)" d="M38 188Q120 128 180 121T340 73V188Z" />
        <path fill="var(--hill-3)" d="M52 188Q136 179 210 141T340 112V188Z" />
        <defs>
          <path
            id="fir"
            d="M0 0L-6 17H-3L-10 30H-6L-14 45H-9L-18 60H-2V66H2V60H18L9 45H14L6 30H10L3 17H6Z"
          />
        </defs>
        <g fill="var(--hill-4)">
          <path d="M129 188L340 145V188Z" />
          <use href="#fir" transform="translate(254 94) scale(1.2)" />
          <use href="#fir" transform="translate(301 53) scale(1.8)" />
          <use href="#fir" transform="translate(218 129) scale(.72)" />
          <use href="#fir" transform="translate(336 114)" />
        </g>
        <path
          d="M153 38q6 0 9 5q4-6 10-6m-40 16q4 0 7 4q4-5 8-5"
          fill="none"
          stroke="var(--hill-3)"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
    </div>
    <section class="panel overview">
      <h2>学习概览</h2>
      <div class="metrics">
        <div>
          <b>{{ Object.keys(records).length }}</b><small>累计刷题</small>
        </div>
        <div>
          <b>{{
            totals.attempts ? Math.round((100 * totals.passes) / totals.attempts) + '%' : '—'
          }}</b><small>正确率</small>
        </div>
        <div>
          <b>{{ chain }}<em> 天</em></b
          ><small>连续打卡</small>
        </div>
        <div>
          <b>{{ days[today]?.length ?? 0 }}</b><small>今日刷题</small>
        </div>
      </div>
    </section>
    <section class="recommend">
      <svg class="rings" viewBox="0 0 180 150" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-width=".85">
          <ellipse
            v-for="i in 16"
            :key="i"
            cx="142"
            cy="45"
            :rx="20 + 7 * i"
            :ry="14 + 4 * i"
            transform="rotate(-38 142 45)"
          />
        </g>
      </svg>
      <span class="flag">{{ focusCount ? '错题优先' : '306 · 历年真题' }}</span>
      <h2>每日推荐</h2>
      <p>
        {{
          focusCount
            ? '推荐 ' + recommended.length + ' 题，先复习 ' + focusCount + ' 道错题'
            : '继续练习 ' + recommended[0]?.year + ' 年真题，共 ' + recommended.length + ' 题'
        }}
      </p>
      <button @click="$emit('start', '每日推荐', recommended)">立即开始 <ArrowRight /></button>
    </section>
    <Library v-if="web" />
    <button class="panel action-card" v-if="draft" @click="$emit('resume')">
      <span class="symbol"><CornerDownLeft /></span
      ><span
        ><b>继续上次答题</b
        ><small
          >已答 {{ draft.answered ?? draft.index }}/{{ draft.ids.length }} · 用时
          {{ duration(draft.seconds) }}</small
        ></span
      ><ChevronRight />
    </button>
    <button v-else class="panel action-card" @click="$emit('browse')">
      <span class="symbol"><CalendarDays /></span
      ><span><b>选择练习</b><small>按年份或考点浏览题库</small></span
      ><ChevronRight />
    </button>
    <button
      class="panel action-card"
      :disabled="!wrong.length"
      @click="$emit('start', '错题复习', wrong)"
    >
      <span class="symbol sql"><BellRing /></span
      ><span
        ><b>错题复习</b
        ><small>{{
          wrong.length ? '还有 ' + wrong.length + ' 道错题待复习' : '暂无待复习的错题'
        }}</small></span
      >
      <span v-if="wrong.length" class="review">开始复习</span>
    </button>
    <section v-if="yesterdayWrong.length" class="panel yesterday-card">
      <div class="yesterday-copy">
        <b>昨日错题复习</b>
        <small>昨天做错的 {{ yesterdayWrong.length }} 道题，趁热打铁再巩固</small>
      </div>
      <button
        class="yesterday-btn"
        aria-label="开始复习昨日错题"
        @click="$emit('start', '昨日错题复习', yesterdayWrong)"
      >
        开始复习 <ArrowRight />
      </button>
    </section>
    <StudyCalendar :today="today" :days="days" :streak="chain" />
  </div>
</template>

<style scoped>
.yesterday-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}
.yesterday-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.yesterday-copy b {
  font-size: 16px;
  color: var(--ink);
}
.yesterday-copy small {
  font-size: 12px;
}
.yesterday-btn {
  flex-shrink: 0;
  min-height: 38px;
  padding: 0 12px;
  border-radius: 20px;
  background: var(--light);
  color: var(--green);
  font-size: 13px;
  font-weight: 600;
}
.yesterday-btn svg {
  width: 15px;
}
@media (max-width: 365px) {
  .yesterday-card {
    flex-direction: column;
    align-items: stretch;
  }
  .yesterday-btn {
    justify-content: center;
  }
}
</style>
