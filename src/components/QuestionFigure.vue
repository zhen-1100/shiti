<script setup lang="ts">
import { ref } from 'vue'
import { Expand, X } from 'lucide-vue-next'
defineProps<{ url: string }>()
const preview = ref<HTMLDialogElement>()
</script>
<template>
  <button class="figure" aria-label="放大题图" @click="preview?.showModal()">
    <img :src="url" alt="本题附图" /><Expand :size="16" />
  </button>
  <dialog ref="preview" aria-label="题图大图" @click.self="preview?.close()">
    <div><img :src="url" alt="题图原图" /></div>
    <button aria-label="关闭大图" @click="preview?.close()"><X /></button>
  </dialog>
</template>
<style scoped>
.figure {
  display: block;
  padding: 6px;
  position: relative;
  width: 100%;
  background: white;
  border: 1px solid var(--line);
  border-radius: 14px;
  margin: 0 0 16px;
  cursor: zoom-in;
}
.figure img {
  display: block;
  width: 100%;
  max-height: 34vh;
  object-fit: contain;
}
.figure svg,
dialog button {
  position: absolute;
  right: 6px;
  top: 6px;
  background: #ffffffed;
  color: var(--green);
  padding: 5px;
  box-sizing: content-box;
  border-radius: 50%;
}
dialog {
  padding: 0;
  border: 0;
  border-radius: 14px;
  width: 96vw;
  max-width: 96vw;
  margin: auto;
  background: white;
}
dialog div {
  overflow: auto;
  max-height: 86dvh;
}
dialog img {
  display: block;
  width: max(100%, 1000px);
  max-width: none;
}
dialog button {
  height: 36px;
  width: 36px;
  display: grid;
  place-items: center;
  border: 1px solid #e3eeea;
}
dialog::backdrop {
  background: rgba(10, 33, 29, 0.65);
}
</style>
