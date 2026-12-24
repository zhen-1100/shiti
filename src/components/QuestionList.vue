<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronRight, BookOpen, Trash2 } from 'lucide-vue-next'
import { questionTypeLabel, type Question } from '../quiz'
import { names, questionSubject } from '../topics'
import type { StartOptions } from '../usePractice'

const props = defineProps<{ title: string; list: Question[] }>()
const emit = defineEmits<{
  start: [title: string, list: Question[], options?: StartOptions]
  browse: []
  remove: [id: string]
}>()

const subject = ref<string>('全部')
// 固定展示「全部 + 六科」全部胶囊（含 0 题科目），不随当前错题/收藏数量隐藏，单行横向滑动。
const subjectsWithCount = computed(() =>
  names.map((name) => ({
    name,
    count: props.list.filter((q) => questionSubject(q) === name).length,
  })),
)
const filtered = computed(() =>
  subject.value === '全部'
    ? props.list
    : props.list.filter((q) => questionSubject(q) === subject.value),
)
const isWrong = computed(() => props.title === '错题本')

const chipsEl = ref<HTMLElement>()
function chooseSubject(next: string) {
  subject.value = next
}
// 「错题」与「收藏」共用同一组件实例：切换标签时回到「全部」与最左端，避免筛选和滚动位置串页。
watch(
  () => props.title,
  () => {
    subject.value = '全部'
    if (chipsEl.value) chipsEl.value.scrollLeft = 0
  },
)
function startAt(index: number) {
  emit('start', props.title, filtered.value, { index })
}
</script>

<template>
  <div class="list question-list">
    <div class="row title">
      <h2>{{ title }}</h2>
      <small>共 {{ filtered.length }} 道</small>
    </div>

    <div ref="chipsEl" class="subject-chips" role="group" aria-label="按学科筛选">
      <button :aria-pressed="subject === '全部'" @click="chooseSubject('全部')">
        全部 {{ list.length }}
      </button>
      <button
        v-for="item in subjectsWithCount"
        :key="item.name"
        :aria-pressed="subject === item.name"
        @click="chooseSubject(item.name)"
      >
        {{ item.name }} {{ item.count }}
      </button>
    </div>

    <template v-if="filtered.length">
      <button class="primary" @click="emit('start', title, filtered)">全部练习</button>
      <article v-for="(q, i) in filtered" :key="q.id" class="panel q-card">
        <div class="q-tags">
          <span class="tag">{{ questionTypeLabel(q) }}</span>
          <span class="tag">{{ questionSubject(q) || '自定义' }}</span>
          <span v-if="q.year" class="tag muted-tag">{{ q.year }} 年</span>
        </div>
        <div class="q-body">
          <button class="q-main" :aria-label="'练习：' + q.stem" @click="startAt(i)">
            <span class="q-text">{{ q.stem }}</span>
          </button>
          <button
            v-if="isWrong"
            class="q-remove"
            aria-label="移除这道错题"
            title="从错题本移除（再次答错会重新加入）"
            @click="emit('remove', q.id)"
          >
            <Trash2 />
          </button>
        </div>
      </article>
    </template>

    <div v-else class="panel empty">
      <BookOpen />
      <p v-if="list.length">该学科下暂无题目，可切换到「全部」查看。</p>
      <p v-else>
        {{
          isWrong
            ? '答错的题目会出现在这里，重做答对后自动移出，也可手动移除。'
            : '在答题页点右上角的书签，就能收藏题目。'
        }}
      </p>
      <button @click="emit('browse')">去刷题 <ChevronRight /></button>
    </div>
  </div>
</template>

<style scoped>
.question-list {
  grid-template-columns: minmax(0, 1fr);
}
.subject-chips {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x pan-y;
}
.subject-chips::-webkit-scrollbar {
  display: none;
}
.subject-chips button {
  flex-shrink: 0;
  min-height: 34px;
  min-width: max-content;
  padding: 0 12px;
  font-size: 13px;
  border-radius: 18px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
  white-space: nowrap;
  transition:
    background-color 0.18s,
    color 0.18s,
    border-color 0.18s;
}
.subject-chips button[aria-pressed='true'] {
  background: var(--btn);
  border-color: var(--btn);
  color: #fff;
  font-weight: 600;
}
.q-card {
  display: grid;
  gap: 8px;
  padding: 14px 16px;
  overflow-wrap: anywhere;
}
.q-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 8px;
  background: var(--light);
  color: var(--green);
}
.muted-tag {
  background: var(--soft);
  color: var(--muted);
}
.q-body {
  display: flex;
  align-items: center;
  gap: 8px;
}
.q-main {
  flex: 1;
  min-width: 0;
  justify-content: flex-start;
  text-align: left;
  color: var(--ink);
  font-size: 15px;
  line-height: 1.65;
  align-items: flex-start;
  padding: 4px 0;
}
.q-text {
  min-width: 0;
}
.q-remove {
  flex-shrink: 0;
  align-self: center;
  min-height: 36px;
  width: 36px;
  min-width: 36px;
  padding: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--muted);
}
.q-remove svg {
  width: 17px;
  height: 17px;
}
</style>
