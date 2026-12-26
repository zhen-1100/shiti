<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { saveFile } from '../saveFile'
import { exportProgress, restoreProgress } from '../learning'
import type { Backup } from '../backup'
const file = ref<HTMLInputElement>()
const candidate = shallowRef<Backup>()
const status = ref(''),
  pending = ref(false)
async function download() {
  pending.value = true
  try {
    const data = await exportProgress()
    await saveFile(
      '拾题备份-' + new Date().toISOString().slice(0, 10) + '.json',
      JSON.stringify(data),
    )
    status.value = '已导出备份，请妥善保管。'
  } catch {
    status.value = '未保存备份。'
  } finally {
    pending.value = false
  }
}
async function read() {
  const selected = file.value?.files?.[0]
  if (!selected) return
  file.value!.value = ''
  candidate.value = undefined
  pending.value = true
  try {
    if (selected.size > 48 * 1024 * 1024) throw Error()
    const { backup } = await import('../backup')
    candidate.value = backup.parse(JSON.parse(await selected.text()))
    status.value = ''
  } catch {
    status.value = '备份格式不正确或超过 48 MB，现有记录未更改。'
  } finally {
    pending.value = false
  }
}
async function restore() {
  if (!candidate.value || pending.value) return
  pending.value = true
  try {
    await restoreProgress(candidate.value)
    location.reload()
  } catch {
    status.value = '恢复失败，请检查备份和本机空间。'
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <h3>本机备份</h3>
  <small>备份当前账号的学习记录、进度、收藏、笔记与自定义题库。对话、密钥及内置真题不导出。</small>
  <input type="file" ref="file" hidden accept=".json" style="display: none" @change="read" />
  <div class="row">
    <button :disabled="pending" @click="download">导出备份</button>
    <button :disabled="pending" @click="file?.click()">恢复备份</button>
  </div>
  <template v-if="candidate">
    <p>
      备份包含 {{ candidate.results.length }} 道练习记录、{{ candidate.imported.length }} 个题库、{{
        candidate.notes.length
      }}
      条笔记。将覆盖当前账号的上述本机数据。请先导出当前备份。
    </p>
    <div class="row">
      <button :disabled="pending" @click="candidate = undefined">取消</button
      ><button :disabled="pending" @click="restore">确认覆盖恢复</button>
    </div>
  </template>
  <p v-if="status" role="status">{{ status }}</p>
</template>
