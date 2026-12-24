<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import {
  Capacitor,
  CapacitorHttp,
  registerPlugin,
  type PluginListenerHandle,
} from '@capacitor/core'
import { ArrowDownToLine } from 'lucide-vue-next'
import { version } from '../../package.json'
import { latest, parseUpdate } from '../update'
const updater = registerPlugin<{
  channel(): Promise<{ name: string }>
  download(input: { version: string; digest: string }): Promise<void>
  install(): Promise<{ permission: boolean }>
  addListener(
    name: string,
    handler: (e: { percent: number }) => void,
  ): Promise<PluginListenerHandle>
}>('AppUpdate')
const modal = ref<HTMLDialogElement>()
const info = ref<ReturnType<typeof parseUpdate>>(null)
const status = ref('')
const checking = ref(false),
  downloading = ref(false),
  ready = ref(false),
  percent = ref(0)
const android = Capacitor.getPlatform() === 'android'
// 「稍后再说」只在本次运行内不再自动弹，冷启动进入应用后若有新版本仍会主动弹出。
let dismissedVersion = ''
let lastAutoCheck = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined

function show(): boolean {
  if (modal.value?.open) return true
  if (document.querySelector('dialog[open]')) return false
  modal.value?.showModal()
  return true
}

function scheduleAutoShow(targetVersion: string, attempt = 0) {
  window.clearTimeout(retryTimer)
  if (
    info.value?.version !== targetVersion ||
    dismissedVersion === targetVersion ||
    document.querySelector('.exercise')
  )
    return
  if (show() || attempt >= 8) return
  retryTimer = window.setTimeout(() => scheduleAutoShow(targetVersion, attempt + 1), 1500)
}

async function check(auto = false) {
  if (!auto) {
    window.clearTimeout(retryTimer)
    show()
  }
  if (checking.value || downloading.value || ready.value) return
  if (!android) {
    status.value = '网页版刷新即可加载新版本。安卓端可在这里下载更新。'
    return
  }
  checking.value = true
  status.value = '正在检查更新…'
  if (!info.value || !auto) info.value = null
  try {
    const { name } = await updater.channel()
    const res = await CapacitorHttp.get({
      url: latest,
      headers: { Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache' },
      connectTimeout: 10000,
      readTimeout: 12000,
    })
    if (res.status !== 200) throw Error()
    info.value = parseUpdate(res.data, version, name)
    status.value = info.value ? '' : '已是最新版本'
    if (info.value && auto) scheduleAutoShow(info.value.version)
  } catch {
    status.value = '暂时无法检查更新，请稍后重试或查看发布页。'
  } finally {
    checking.value = false
  }
}
function open() {
  void check(false)
}
function close() {
  window.clearTimeout(retryTimer)
  if (info.value && !ready.value) dismissedVersion = info.value.version
  modal.value?.close()
}
async function install() {
  if (!info.value || downloading.value) return
  let listener: PluginListenerHandle | undefined
  try {
    if (!ready.value) {
      downloading.value = true
      percent.value = 0
      status.value = ''
      listener = await updater.addListener('progress', (e) => (percent.value = e.percent))
      await updater.download({ version: info.value.version, digest: info.value.digest })
      ready.value = true
      if (!modal.value?.open) return
    }
    const { permission } = await updater.install()
    status.value = permission
      ? '请允许拾题安装应用，返回后点「继续安装」。'
      : '安装包已校验，请在系统窗口确认更新。'
  } catch (e) {
    status.value = e instanceof Error ? e.message : '更新失败，请重试。'
  } finally {
    downloading.value = false
    await listener?.remove()
  }
}
function onVisible() {
  if (!document.hidden && android && Date.now() - lastAutoCheck > 30 * 60000) {
    lastAutoCheck = Date.now()
    void check(true)
  }
}
onMounted(() => {
  window.addEventListener('shiti:update', open)
  document.addEventListener('visibilitychange', onVisible)
  // 每次冷启动进入应用都主动检查新版本，不再受 6 小时间隔限制。
  if (android) {
    lastAutoCheck = Date.now()
    void check(true)
  }
})
onBeforeUnmount(() => {
  window.clearTimeout(retryTimer)
  window.removeEventListener('shiti:update', open)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>
<template>
  <dialog ref="modal" aria-label="拾题更新" @cancel.prevent="close">
    <ArrowDownToLine class="update-icon" />
    <h2>{{ info ? '发现新版本 ' + info.version : '检查更新' }}</h2>
    <small
      >当前版本 v{{ version }} <template v-if="info"> · {{ info.size }} MB</template></small
    >
    <p v-if="info">{{ info.notes }}</p>
    <p v-if="status" role="status">{{ status }}</p>
    <template v-if="downloading"
      ><progress :value="percent" max="100"></progress
      ><small>{{
        percent === 100 ? '正在校验安装包' : '正在下载 ' + percent + '%'
      }}</small></template
    >
    <a
      v-if="!checking && !downloading"
      href="https://github.com/zhen-1100/shiti-releases/releases/latest"
      target="_blank"
      rel="noopener"
      >查看 GitHub 发布页</a
    >
    <div class="actions">
      <button @click="close">{{ info && !downloading ? '稍后再说' : '关闭' }}</button>
      <button v-if="info" class="primary" :disabled="downloading" @click="install">
        {{ ready ? '继续安装' : downloading ? '下载中' : '立即更新' }}
      </button>
      <button v-else-if="android && !checking" class="primary" @click="open">重新检查</button>
    </div>
  </dialog>
</template>
<style scoped>
.update-icon {
  color: var(--green);
  margin-bottom: 10px;
}
h2 {
  margin-bottom: 4px;
}
p {
  white-space: pre-line;
  overflow-wrap: anywhere;
  margin: 16px 0;
  font-size: 15px;
  max-height: 32dvh;
  overflow: auto;
}
a {
  color: var(--green);
  font-size: 14px;
  display: block;
  margin: 12px 0;
}
progress {
  width: 100%;
  accent-color: var(--green);
}
</style>
