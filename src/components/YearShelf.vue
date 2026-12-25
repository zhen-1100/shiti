<script setup lang="ts">
import { byYear } from '../papers'
import type { Question, RecordEntry } from '../quiz'
import type { StartOptions } from '../usePractice'
defineProps<{ records: Record<string, RecordEntry> }>()
const emit = defineEmits<{
  start: [name: string, questions: Question[], options?: StartOptions]
}>()
const years = [...byYear.keys()].filter((y) => byYear.get(y)?.length).sort((a, b) => b - a)
function choose(year: number) {
  const questions = byYear.get(year)
  // 只有从年份入口进入的整卷才带 annual 标记，报告页据此决定是否显示总分。
  if (questions?.length) emit('start', year + ' 年真题', questions, { annual: year })
}
</script>
<template>
  <h2>选择年份 · 306 西医综合</h2>
  <div class="years">
    <button v-for="year in years" :key="year" :disabled="!byYear.has(year)" @click="choose(year)">
      {{ year }}
      <small v-if="!byYear.has(year)">暂无题目</small>
      <small v-else-if="byYear.get(year)?.some((q) => records[q.id])"
        >已练 {{ byYear.get(year)?.filter((q) => records[q.id]).length }} 题</small
      >
    </button>
  </div>
</template>
<style scoped>
.years {
  margin-top: 14px;
}
.years button:disabled {
  opacity: 0.6;
}
</style>
