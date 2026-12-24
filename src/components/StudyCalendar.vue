<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { dayKey, studyLevel } from '../study'

const props = defineProps<{ today: string; days: Record<string, string[]>; streak: number }>()
const selected = ref(props.today)
const month = ref(new Date(props.today.slice(0, 7) + '-01T12:00:00'))
watch(
  () => props.today,
  (value) => {
    selected.value = value
    month.value = new Date(value.slice(0, 7) + '-01T12:00:00')
  },
)
function move(change: number) {
  month.value = new Date(month.value.getFullYear(), month.value.getMonth() + change, 1)
  selected.value = dayKey(month.value).slice(0, 7) === props.today.slice(0, 7) ? props.today : ''
}
const dates = computed(() => {
  const y = month.value.getFullYear(),
    m = month.value.getMonth()
  return Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
    const key = dayKey(new Date(y, m, i + 1))
    const n = props.days[key]?.length ?? 0
    return { key, n, level: studyLevel(n) }
  })
})
</script>
<template>
  <section class="panel calendar">
    <div class="row">
      <h2>学习日历</h2>
      <small>连续打卡 {{ streak }} 天</small>
    </div>
    <div class="row month">
      <button aria-label="上个月" @click="move(-1)"><ChevronLeft /></button>
      <b>{{ month.getFullYear() }}年{{ month.getMonth() + 1 }}月</b>
      <button aria-label="下个月" @click="move(1)"><ChevronRight /></button>
    </div>
    <div class="dates">
      <small v-for="w in '日一二三四五六'" :key="w">{{ w }}</small>
      <button
        v-for="(day, i) in dates"
        :key="day.key"
        :style="{ gridColumnStart: i === 0 ? month.getDay() + 1 : undefined }"
        :aria-label="day.key + ' 刷题 ' + day.n + ' 道'"
        :aria-current="day.key === today ? 'date' : undefined"
        :aria-pressed="selected === day.key"
        @click="selected = day.key"
      >
        <span :class="'level' + day.level">{{ i + 1 }}</span>
      </button>
    </div>
    <div class="row legend">
      <small aria-live="polite">{{
        selected
          ? (selected === today ? '今天' : selected.slice(5).replace('-', '月') + '日') +
            ' · ' +
            (days[selected]?.length ?? 0) +
            ' 题'
          : '本月练习 ' + dates.filter((d) => d.n).length + ' 天'
      }}</small><small title="少于100题少，少于200题中，200题及以上多"
        >少 <i class="level1" /> 中 <i class="level2" /> 多 <i class="level3"
      /></small>
    </div>
  </section>
</template>
