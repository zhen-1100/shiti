<script setup lang="ts">
import { computed } from 'vue'
import { Check, X } from 'lucide-vue-next'
import { sourceTitle } from '../papers'
import { questionTypeLabel, type Question } from '../quiz'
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
      >{{ questionTypeLabel(current)
      }}<template v-if="current.year"> · {{ sourceTitle(current) }}</template></span
    >
  </div>
  <p v-if="current.context" class="context">{{ current.context }}</p>
  <h1>{{ current.stem }}</h1>
  <QuestionFigure v-if="current.figure" :key="current.id" :url="current.figure" />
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
