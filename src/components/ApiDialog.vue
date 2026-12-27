<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { pages } from '../web'
import {
  complete,
  configure,
  connected,
  currentKey,
  vaultWarning,
  disconnect,
  presets,
  settings,
  validated,
} from '../model'
const dialog = ref<HTMLDialogElement>()
const draft = ref({ ...settings.value })
const key = ref('')
const info = ref('')
const pending = ref(false)
let controller: AbortController | undefined
const host = computed(() => {
  try {
    return new URL(draft.value.base).host
  } catch {
    return ''
  }
})
watch(
  () => draft.value.base,
  () => {
    if (key.value) {
      key.value = ''
      info.value = '接口已变更，请填写该服务商的密钥。'
    }
  },
  { flush: 'sync' },
)
async function clearConfig() {
  pending.value = true
  try {
    await disconnect()
    close()
  } catch {
    info.value = '未能清除安全存储，请重试。'
  } finally {
    pending.value = false
  }
}
function preset(provider: (typeof presets)[number]) {
  draft.value = { base: provider.base, model: provider.model }
  info.value = ''
}
function open() {
  draft.value = { ...settings.value }
  key.value = currentKey()
  info.value = vaultWarning.value
  dialog.value?.showModal()
}
function close() {
  key.value = ''
  controller?.abort()
  dialog.value?.close()
}
async function save() {
  pending.value = true
  try {
    await configure(draft.value, key.value)
    close()
  } catch (e) {
    info.value = (e as Error).message
  } finally {
    pending.value = false
  }
}
async function test() {
  pending.value = true
  const request = (controller = new AbortController())
  info.value = '正在连接…'
  try {
    const config = validated(draft.value, key.value)
    await complete(
      [{ role: 'user', content: '请只回复 OK' }],
      request.signal,
      64,
      config,
      key.value,
    )
    if (!request.signal.aborted) info.value = '连接成功，点「启用」即可使用。'
  } catch (e) {
    if (!request.signal.aborted) info.value = (e as Error).message
  } finally {
    if (controller === request) pending.value = false
  }
}
defineExpose({ open })
</script>
<template>
  <dialog ref="dialog" aria-label="接入 API" @cancel="close">
    <div class="row">
      <h2>接入 API</h2>
      <button aria-label="关闭配置" @click="close"><X /></button>
    </div>
    <small v-if="pages">请使用允许浏览器跨域访问的 HTTPS 兼容接口。提问内容和密钥会直接发送至你配置的服务，刷新页面后需重新填写密钥。</small>
    <small v-else
      >支持 OpenAI
      兼容接口。安卓按本机账号加密保存密钥，网页版刷新后需重新填写。更换接口时须重新输入。</small
    >
    <div class="row">
      <button
        v-for="provider in presets"
        :key="provider.name"
        @click="preset(provider)"
        :disabled="pending"
      >
        {{ provider.name }}
      </button>
    </div>
    <form @submit.prevent="save" autocomplete="off">
      <label
        >接口地址<input
          v-model="draft.base"
          type="url"
          :disabled="pending"
          @input="info = ''"
          required
      /></label>
      <label
        >模型名称<input v-model="draft.model" :disabled="pending" @input="info = ''" required
      /></label>
      <label
        >API Key<input
          type="password"
          v-model="key"
          autocomplete="off"
          @input="info = ''"
          :disabled="pending"
          :placeholder="'填写该接口的密钥'"
          required
      /></label>
      <small
        >请求将发往 {{ host || '所填服务商' }}，可能产生费用。仅在测试、在线提问或 AI
        整理时联网。请勿提交个人隐私。</small
      >
      <p v-if="info" role="status">{{ info }}</p>
      <div class="row">
        <button type="button" :disabled="pending" @click="test">测试连接</button
        ><button class="primary" :disabled="pending">启用</button>
      </div>
      <button
        v-if="connected || vaultWarning"
        :disabled="pending"
        type="button"
        @click="clearConfig"
      >
        断开并清除配置
      </button>
    </form>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(420px, 94%);
  max-height: 90dvh;
}
h2 {
  margin: 0;
}
form {
  display: grid;
  gap: 12px;
  min-width: 0;
}
label {
  min-width: 0;
  font-size: 14px;
}
.row {
  gap: 14px;
}
small,
p {
  overflow-wrap: anywhere;
  font-size: 13px;
}
button:disabled {
  opacity: 0.55;
}
</style>
