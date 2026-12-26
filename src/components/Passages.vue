<script setup lang="ts">
import type { Passage } from '../library'
defineProps<{ items: Passage[] }>()
</script>
<template>
  <div class="passages">
    <small v-if="items[0]?.retrieval">{{ items[0].retrieval }}</small>
    <details v-for="(p, i) in items" :key="p.book + p.page">
      <summary>[{{ i + 1 }}] {{ p.title }} · PDF 第 {{ p.page }} 页</summary>
      <small>{{ p.chapter }} {{ p.printed ? ' · 书页 ' + p.printed : '' }}</small>
      <p>{{ p.body }}</p>
      <a
        v-if="/^[a-f0-9]{64}$/.test(p.book)"
        :href="'/api/library/pdf/' + p.book + '#page=' + p.page"
        target="_blank"
        rel="noopener"
        >打开原文第 {{ p.page }} 页 ↗</a
      >
    </details>
  </div>
</template>
<style scoped>
.passages {
  display: grid;
  gap: 6px;
  margin: 10px 0;
  font-size: 14px;
}
details {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  overflow-wrap: anywhere;
}
summary,
a {
  cursor: pointer;
  color: var(--green);
  font-weight: 600;
}
p {
  margin: 8px 0;
  line-height: 1.8;
}
small {
  color: var(--muted);
}
</style>
