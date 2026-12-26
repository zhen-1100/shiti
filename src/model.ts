import { completionStream } from './stream'
import { ref } from 'vue'
import {
  Capacitor,
  CapacitorHttp,
  registerPlugin,
  type PluginListenerHandle,
} from '@capacitor/core'
import { currentUser } from './auth/session'
import { saveApi, readApi, clearApi, androidVault } from './auth/vault'

const nativeStream = registerPlugin<{
  addListener(
    event: 'chunk',
    cb: (v: { id: string; line: string }) => void,
  ): Promise<PluginListenerHandle>
  start(options: {
    url: string
    auth: string
    body: string
    id: string
  }): Promise<{ status: number; text?: string; streaming?: boolean }>
  cancel(options: { id: string }): Promise<void>
}>('AnswerStream')
export type Settings = { base: string; model: string }
export type Turn = { role: 'user' | 'assistant' | 'system'; content: string }
// 本机对话记录：AI 回复可携带该轮检索到的相关题 ID，随各自气泡保存，不随追问覆盖。
export type ChatTurn = Turn & { sources?: string[]; passages?: import('./library').Passage[] }
export const presets = [
  {
    name: '阿里云百炼',
    base: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen4-max',
  },
  { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', model: 'Deepseek-V4.1-flash' },
]
const defaultConfig = { base: presets[0].base, model: presets[0].model }
export const settings = ref<Settings>({ ...defaultConfig })
let token = ''
export const connected = ref(false)
export const vaultWarning = ref('')

// Only restore credentials after validating the complete endpoint/key pair.
export async function restoreApi() {
  const id = currentUser.value?.id
  for (const name of Object.keys(localStorage)) {
    const match = /^shiti:(?:([a-f0-9-]{36}):)?api$/.exec(name)
    if (!match) continue
    try {
      if (androidVault && match[1]) {
        const saved = JSON.parse(localStorage.getItem(name)!)
        const config = validated(saved, saved.key)
        if (!(await readApi(match[1])))
          await saveApi(match[1], JSON.stringify({ ...config, key: saved.key.trim() }))
      }
    } catch {
      vaultWarning.value = '旧配置无法安全迁移，请重新填写密钥。'
    } finally {
      localStorage.removeItem(name)
    }
  }
  if (!id || !androidVault) return
  try {
    const raw = await readApi(id)
    if (!raw) return
    const saved = JSON.parse(raw)
    settings.value = validated(saved, saved.key)
    token = saved.key.trim()
    connected.value = true
  } catch {
    vaultWarning.value = '无法读取安全存储，请重新配置 API。'
  }
}
export function currentKey() {
  return token
}
export function validated(value: Settings, key: string) {
  let url: URL
  try {
    url = new URL(value.base.trim())
  } catch {
    throw Error('请填写完整的 HTTPS 接口地址。')
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw Error('接口必须使用 HTTPS，不能包含账号、参数或锚点。')
  if (!value.model.trim() || !key.trim() || /\s/.test(key.trim()))
    throw Error('请填写模型名和有效的 API Key。')
  return {
    base: url.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, ''),
    model: value.model.trim(),
  }
}
export async function configure(value: Settings, key: string) {
  const trimmedKey = key.trim()
  const next = validated(value, trimmedKey)
  if (!currentUser.value) throw Error('请先登录。')
  await saveApi(currentUser.value.id, JSON.stringify({ ...next, key: trimmedKey }))
  vaultWarning.value = ''
  settings.value = next
  token = trimmedKey
  connected.value = true
}
export async function disconnect() {
  if (currentUser.value) await clearApi(currentUser.value.id)
  vaultWarning.value = ''
  token = ''
  connected.value = false
  settings.value = { ...defaultConfig }
}
const INCOMPLETE_NOTE = '\n\n（本次回答未完整结束，你可以发送“继续”让我接着讲。）'

function finishStream(stream: ReturnType<typeof completionStream>) {
  const text = stream.finish()
  const state = stream.state()
  return !state.finished || state.finishReason === 'length' ? text + INCOMPLETE_NOTE : text
}

export async function complete(
  messages: Turn[],
  signal: AbortSignal,
  limit = 900,
  config = settings.value,
  key = token,
  render?: (text: string) => void,
  usage?: (tokens: number) => void,
) {
  const { base, model } = validated(config, key)
  const url = base + '/chat/completions'
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key.trim() }
  const data = {
    model,
    messages,
    stream: !!render,
    temperature: 0.15,
    max_tokens: limit,
  }
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal.throwIfAborted()
  signal.addEventListener('abort', stop, { once: true })
  // 长文整理输出 tokens 大、耗时久，给足 5 分钟；普通问答仍 60 秒超时。
  const timeout = setTimeout(stop, limit >= 4000 ? 300000 : 60000)
  let status: number, body: any
  try {
    if (Capacitor.isNativePlatform() && render) {
      const id = crypto.randomUUID()
      const stream = completionStream(render)
      let streamError: unknown
      const listener = await nativeStream.addListener('chunk', (part) => {
        if (part.id !== id || controller.signal.aborted) return
        try {
          stream.push(part.line + '\n')
        } catch (e) {
          streamError = e
          void nativeStream.cancel({ id })
        }
      })
      const cancel = () => {
        void nativeStream.cancel({ id })
      }
      controller.signal.addEventListener('abort', cancel, { once: true })
      try {
        controller.signal.throwIfAborted()
        let response: { status: number; text?: string; streaming?: boolean } | undefined
        try {
          response = await nativeStream.start({
            id,
            url,
            auth: headers.Authorization,
            body: JSON.stringify(data),
          })
        } catch (e) {
          if (!stream.state().text) throw streamError ?? e
        }
        if (controller.signal.aborted && !stream.state().text) controller.signal.throwIfAborted()
        if (stream.state().text) return finishStream(stream)
        status = response?.status ?? 0
        if (response?.text) {
          if (response.streaming) {
            const final = completionStream(() => {})
            final.push(response.text)
            return finishStream(final)
          }
          try {
            body = JSON.parse(response.text)
          } catch {
            body = null
          }
        }
      } finally {
        controller.signal.removeEventListener('abort', cancel)
        await listener.remove()
      }
    } else if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.post({
        url,
        headers,
        data,
        connectTimeout: 15000,
        readTimeout: 60000,
        disableRedirects: true,
      })
      status = response.status
      body = response.data
    } else {
      const response = await fetch(url, {
        method: 'POST',
        body: JSON.stringify(data),
        headers,
        redirect: 'error',
        credentials: 'omit',
        signal: controller.signal,
      })
      status = response.status
      if (
        render &&
        response.ok &&
        response.body &&
        response.headers.get('content-type')?.includes('text/event-stream')
      ) {
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        const stream = completionStream(render)
        try {
          try {
            while (true) {
              const part = await reader.read()
              if (part.done) break
              stream.push(decoder.decode(part.value, { stream: true }))
            }
            stream.push(decoder.decode())
          } catch (e) {
            if (!stream.state().text) throw e
          }
          return finishStream(stream)
        } finally {
          reader.releaseLock()
        }
      }
      body = await response.json().catch(() => null)
    }
  } catch {
    throw Error(
      controller.signal.aborted
        ? '请求超时或已取消。'
        : '连接失败，请检查网络和接口地址。浏览器需要服务商允许跨域。',
    )
  } finally {
    clearTimeout(timeout)
    signal.removeEventListener('abort', stop)
  }
  signal.throwIfAborted()
  if (status === 401 || status === 403) throw Error('鉴权失败，请检查 API Key 和模型权限。')
  if (status === 429) throw Error('请求受限，请检查额度或稍后重试。')
  if (status < 200 || status >= 300)
    throw Error('模型请求失败（' + status + '），请检查地址与模型名。')
  if (Number.isSafeInteger(body?.usage?.total_tokens)) usage?.(body.usage.total_tokens)
  const answer = body?.choices?.[0]?.message?.content
  if (typeof answer !== 'string' || !answer.trim())
    throw Error('接口未返回可用文本，请确认支持 Chat Completions。')
  return answer.trim()
}
