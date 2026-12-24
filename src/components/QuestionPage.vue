<script setup lang="ts">
import { computed } from 'vue'
import { Check, X } from 'lucide-vue-next'
import { sourceTitle } from '../papers'
import type { Question } from '../quiz'
import QuestionFigure from './QuestionFigure.vue'

const props = defineProps<{
  current: Question
  index: number
  reading: boolean
  review?: boolean
  oldPage: boolean
  picks: number[]
  reveal: boolean | null
  busy: boolean
  letters: string
}>()
const emit = defineEmits<{ pick: [number] }>()
const shown = computed(
  () => props.reading || props.review || props.oldPage || props.reveal !== null,
)
const verdict = computed(() => {
  if (props.reading) return '背题模式'
  if (props.oldPage) return '历史作答'
  if (props.picks.length === 0 && (props.review || props.reveal !== null)) return '未作答'
  return props.reveal ? '答对了' : '回答有误'
})
</script>

<template>
  <div class="folio">
    <span class="page-no">{{ String(index + 1).padStart(2, '0') }}</span>
    <span class="caption"
      >{{ current.correct.length > 1 ? '多选题' : current.kind === '判断' ? '判断题' : '单选题'
      }}<template v-if="current.year"> · {{ sourceTitle(current) }}</template></span
    >
  </div>
  <p v-if="current.context" class="context">{{ current.context }}</p>
  <h1>{{ current.stem }}</h1>
  <QuestionFigure v-if="current.figure" :key="current.id" :url="current.figure" />
  <svg
    v-if="current.id === 'ecg-1'"
    class="trace"
    viewBox="0 0 328 68"
    role="img"
    aria-label="两个心动周期示意"
  >
    <path
      d="M0 40H19 Q25 27 32 40H47L50 44L55 6L60 57L64 40H84C96 40 97 24 107 24S118 40 132 40H183Q189 27 196 40H211L214 44L219 6L224 57L228 40H248C260 40 261 24 271 24S282 40 296 40H328"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linejoin="round"
    />
  </svg>
  <div class="choices">
    <button
      v-for="(choice, i) in current.choices"
      :key="current.id + i"
      :aria-pressed="picks.includes(i)"
      :disabled="busy || shown"
      :class="{
        right: shown && current.correct.includes(i),
        bad: !reading && reveal === false && picks.includes(i) && !current.correct.includes(i),
      }"
      @click="emit('pick', i)"
    >
      <span>{{ letters[i] }}</span>{{ choice }}
      <Check v-if="shown ? current.correct.includes(i) : picks.includes(i)" /><X
        v-else-if="shown && !reading && picks.includes(i)"
      />
    </button>
  </div>
  <div v-if="shown" class="detail" role="status">
    <b
      >{{ verdict }} · {{ current.year ? '参考答案' : '正确答案' }}
      {{ current.correct.map((i) => letters[i]).join('、') }}</b
    >
    <p v-if="current.examNote">{{ current.examNote }}</p>
    <p v-else-if="current.guide || !current.year">{{ current.guide || current.reason }}</p>
  </div>
</template>
