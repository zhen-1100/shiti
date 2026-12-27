<script setup lang="ts">
import BackupTools from '../components/BackupTools.vue'
import ApiDialog from '../components/ApiDialog.vue'
import { connected, settings } from '../model'
import { computed, ref } from 'vue'
import {
  CalendarDays,
  Pencil,
  ChevronRight,
  ChartNoAxesCombined,
  Sparkles,
  Download,
  CircleHelp,
  Settings,
  Trash2,
  X,
  Sun,
  Moon,
  Palette as PaletteIcon,
  LogOut,
  Upload,
} from 'lucide-vue-next'
import { pages, web } from '../web'
import { currentUser, saveUserProfile, signOut, deleteCurrentAccount } from '../auth/session'
import { avatarIcons, loadAvatarFile } from '../auth/avatar'
import { daysUntil, streak, reviewPlan, duration } from '../study'
import { questionSubject } from '../topics'
import type { Bank } from '../bank'
import type { Question, RecordEntry } from '../quiz'
import { paletteList, paletteMeta } from '../palettes'
import { activePalette } from '../paletteState'

const props = defineProps<{
  today: string
  target: string
  dark: boolean
  elapsed: number
  days: Record<string, string[]>
  totals: { attempts: number; passes: number }
  groups: Bank[]
  records: Record<string, RecordEntry>
}>()
const emit = defineEmits<{
  theme: []
  setDate: []
  upload: []
  review: []
  start: [title: string, questions: Question[]]
}>()

const user = computed(() => currentUser.value!)
const countdown = computed(() => {
  const n = daysUntil(props.today, props.target)
  return !props.target
    ? '设置考研日期'
    : n < 0
      ? '考试已结束'
      : n === 0
        ? '今天考试'
        : '距考研 ' + n + ' 天'
})
const bankReport = computed(() =>
  props.groups
    .map((b) => {
      const done = b.questions.filter((q) => props.records[q.id])
      return {
        id: b.id,
        name: b.name,
        total: b.questions.length,
        count: done.length,
        wrong: done.filter((q) => !props.records[q.id].lastCorrect).length,
      }
    })
    .filter((b) => b.count)
    .sort((a, b) => b.count - a.count),
)
const missed = computed(() => bankReport.value.reduce((sum, b) => sum + b.wrong, 0))
const subjectStats = computed(() => {
  const map = new Map<string, { subject: string; seen: number; wrong: number; rate: number }>()
  const seenIds = new Set<string>()
  for (const bank of props.groups) {
    for (const q of bank.questions) {
      if (seenIds.has(q.id)) continue
      seenIds.add(q.id)
      const record = props.records[q.id]
      if (!record) continue
      const name = questionSubject(q) || '未分科'
      const item = map.get(name) ?? { subject: name, seen: 0, wrong: 0, rate: 0 }
      item.seen++
      if (!record.lastCorrect) item.wrong++
      map.set(name, item)
    }
  }
  return [...map.values()]
    .map((s) => ({ ...s, rate: s.seen ? Math.round(((s.seen - s.wrong) / s.seen) * 100) : 0 }))
    .sort((a, b) => a.rate - b.rate)
})
const plan = computed(() => reviewPlan(props.groups, props.records))
const metrics = computed(() => [
  [Object.keys(props.records).length, '总刷题'],
  [
    props.totals.attempts
      ? Math.round((100 * props.totals.passes) / props.totals.attempts) + '%'
      : '—',
    '正确率',
  ],
  [
    props.elapsed < 60
      ? props.elapsed + ' 秒'
      : props.elapsed < 3600
        ? Math.floor(props.elapsed / 60) + ' 分'
        : (props.elapsed / 3600).toFixed(1) + ' h',
    '学习时长',
  ],
  [streak(props.today, props.days), '连续打卡'],
])
const items = [
  { name: '学习报告', icon: ChartNoAxesCombined },
  { name: 'AI 导题', icon: Sparkles },
  { name: '使用帮助', icon: CircleHelp },
  { name: '检查更新', icon: Download },
  { name: '设置', icon: Settings },
  { name: '主题颜色', icon: PaletteIcon },
  ...(pages ? [] : [{ name: '注销账号', icon: Trash2 }]),
]
const faqs = [
  {
    q: '练习、模考和背题有什么区别？',
    a: '答题页顶部的「练习」会在确认答案后立刻给出解析；「模考」可以自由改选，不显示对错，在答题卡点击「交卷」后统一判分并生成成绩报告。模考交卷时未作答的题只计入报告的未答数，不会写入错题本。顶部「背题」直接展示答案，适合快速过题。',
  },
  {
    q: '错题怎样移出或自动清除？',
    a: '最近一次答错的题会留在错题本；重做做对后立即自动移出。你也可以在错题列表点「移除」手动隐藏，之后再次答错该题会自动回到错题本。',
  },
  {
    q: '怎么换整套主题颜色？',
    a: '点「我的」菜单里「设置」下方的「主题颜色」（也可进「设置」点「主题颜色」），有青杉绿、静谧蓝、葡萄紫、暖阳橙、蔷薇粉、墨岩青六套配色。点色卡立即切换全部界面颜色，深色模式下也会使用对应色板的深色系配色，并保存在本机。',
  },
  {
    q: 'AI 导题怎么自动识别？',
    a: '选择文件或粘贴题目后先进入文字页，核对或修改文字后点「预览题目」查看结果，支持常见排版、折行、行内连排选项与紧凑答案表。个别缺选项或答案的段落会列入未识别片段提示，不影响其余题目直接导入；只有全部无法识别时才需修改原文或尝试「AI 整理」（发送前需确认）。',
  },
  {
    q: '「问拾题」的 API Key 会上传或保存吗？',
    a: '安卓端按本机账号加密保存密钥，网页版只在当前页面内存中使用。切换接口需重新填写，点「断开并清除配置」可删除已保存的配置。',
  },
  pages ? {
    q: '在线体验版如何保存进度？',
    a: '记录只保存在当前浏览器。使用无痕模式、清除网站数据或更换设备可能导致进度丢失。请在「我的 → 设置 → 本机备份」中导出备份。',
  } : {
    q: '本机多个账号之间如何隔离？退出登录和注销有什么区别？',
    a: web ? '记录按账号保存在本机数据库。退出后可重新登录，注销会永久删除该账号的记录。' : '每个账号拥有独立的本地数据库和偏好设置。第一个注册的账号会自动继承旧版游客记录，后续账号从零开始。退出登录只是回到登录页，记录保留；注销账号需要输入登录账号确认，会永久删除该账号的全部本机记录。',
  },
]

const api = ref<InstanceType<typeof ApiDialog>>()
const dialog = ref<HTMLDialogElement>()
const panel = ref('')
const nickname = ref('')
const avatar = ref(0)
const avatarImage = ref<string | undefined>()
const confirmUsername = ref('')
const error = ref('')
const loadingImage = ref(false)
const removing = ref(false)
const avatarInput = ref<HTMLInputElement>()

const previewPresetIcon = computed(() => avatarIcons[avatar.value] ?? avatarIcons[0])
const identityIcon = computed(() => avatarIcons[user.value.avatar] ?? avatarIcons[0])

const paletteName = computed(() => paletteMeta(activePalette.value).name)
function choosePalette(id: string) {
  activePalette.value = id
}
function open(name: string) {
  if (name === '检查更新') {
    window.dispatchEvent(new Event('shiti:update'))
    return
  }
  if (name === 'AI 导题') {
    emit('upload')
    return
  }
  panel.value = name
  nickname.value = name === '编辑资料' ? user.value.nickname : ''
  avatar.value = user.value.avatar
  avatarImage.value = user.value.avatarImage
  confirmUsername.value = ''
  error.value = ''
  if (!dialog.value?.open) dialog.value?.showModal()
}
function startPlan(g: ReturnType<typeof reviewPlan>[number]) {
  dialog.value?.close()
  emit('start', g.name, g.questions)
}
function changeDate() {
  dialog.value?.close()
  emit('setDate')
}
async function pickImage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || loadingImage.value) return
  loadingImage.value = true
  error.value = ''
  try {
    avatarImage.value = await loadAvatarFile(file)
  } catch (e) {
    error.value = (e as Error).message || '图片读取失败，请换一张。'
  } finally {
    loadingImage.value = false
  }
}
function choosePreset(index: number) {
  avatar.value = index
  avatarImage.value = undefined
}
function reviewWrong() {
  dialog.value?.close()
  emit('review')
}
async function save() {
  try {
    await saveUserProfile(nickname.value.trim(), avatar.value, avatarImage.value)
    dialog.value?.close()
  } catch (e) {
    error.value = (e as Error).message || '保存失败，请检查昵称。'
  }
}
async function removeAccount() {
  if (!user.value || confirmUsername.value.trim() !== user.value.username || removing.value) return
  removing.value = true
  error.value = ''
  try {
    await deleteCurrentAccount(confirmUsername.value.trim())
  } catch (e) {
    error.value = (e as Error).message || '注销失败，请重试。'
    removing.value = false
  }
}
async function logout() {
  try {
    await signOut()
  } catch {
    error.value = '退出失败，请重试。'
  }
}
</script>

<template>
  <section class="profile">
    <div class="panel identity">
      <div class="identity-avatar">
        <img v-if="user.avatarImage" :src="user.avatarImage" alt="我的头像" />
        <component v-else :is="identityIcon" />
      </div>
      <div class="identity-info">
        <h2>{{ user.nickname }}</h2>
        <small v-if="pages" class="login-id">在线体验 · 进度仅保存在此浏览器</small>
        <small v-else class="login-id">账号：{{ user.username }}</small>
        <div>
          <button class="badge" @click="emit('setDate')"><CalendarDays />{{ countdown }}</button>
        </div>
      </div>
      <button v-if="!pages" class="edit-btn" aria-label="编辑资料" @click="open('编辑资料')">
        <Pencil />
      </button>
    </div>

    <section class="panel stats-panel">
      <h2>学习数据</h2>
      <div class="stats">
        <div v-for="([value, label], i) in metrics" :key="i">
          <strong>{{ value }}</strong><small>{{ label }}</small>
        </div>
      </div>
      <p class="study-days">
        累计学习 {{ Object.keys(days).length }} 天 · 专注 {{ duration(elapsed) }}
      </p>
    </section>

    <button class="coach" @click="api?.open()">
      <span
        ><b>接入 API</b
        ><small>{{
          connected ? '已启用 · ' + settings.model : '用自己的模型提问、分析错因和导题'
        }}</small></span
      >
      <span>{{ connected ? '管理' : '配置' }}<ChevronRight /></span>
    </button>
    <ApiDialog ref="api" />

    <div class="panel menu">
      <button v-for="item in items" :key="item.name" @click="open(item.name)">
        <component :is="item.icon" />{{ item.name }}<ChevronRight />
      </button>
    </div>

    <p v-if="pages" class="footnote">换设备或清除浏览器数据前，请先到「设置」导出本机备份。</p>
    <template v-else>
      <button class="logout-btn" @click="open('退出登录')"><LogOut />退出登录</button>
      <p class="footnote">{{ web ? '账号与学习记录保存在本机 SQLite 数据库。' : '账号与学习记录仅保存在本机，不会上传服务器。' }}</p>
    </template>

    <dialog ref="dialog" class="profile-dialog" :aria-label="panel">
      <div class="profile-dialog-head">
        <h2>{{ panel }}</h2>
        <button aria-label="关闭" @click="dialog?.close()"><X /></button>
      </div>

      <div class="profile-dialog-body">
        <form v-if="panel === '编辑资料'" class="profile-form" @submit.prevent="save">
          <div class="avatar-preview">
            <img v-if="avatarImage" :src="avatarImage" alt="头像预览" />
            <component v-else :is="previewPresetIcon" />
          </div>
          <div class="avatar-actions">
            <button type="button" :disabled="loadingImage" @click="avatarInput?.click()">
              <Upload />{{ loadingImage ? '处理中…' : '选择图片' }}
            </button>
            <button v-if="avatarImage" type="button" @click="avatarImage = undefined">
              恢复默认头像
            </button>
          </div>
          <small class="avatar-tip">支持 JPG、PNG、WebP、GIF，图片需小于 15 MB</small>
          <input
            ref="avatarInput"
            class="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-label="选择头像图片"
            @change="pickImage"
          />
          <div class="preset-row" role="group" aria-label="预设头像">
            <button
              v-for="(icon, index) in avatarIcons"
              :key="index"
              type="button"
              :aria-label="'头像 ' + (index + 1)"
              :aria-pressed="!avatarImage && avatar === index"
              @click="choosePreset(index)"
            >
              <component :is="icon" />
            </button>
          </div>
          <label class="field-label">
            昵称
            <input v-model="nickname" aria-label="昵称" maxlength="32" required />
          </label>
          <p v-if="error" role="alert">{{ error }}</p>
          <div class="dialog-btn-row">
            <button type="button" @click="dialog?.close()">取消</button>
            <button type="submit" class="primary" :disabled="loadingImage">保存</button>
          </div>
        </form>

        <div v-else-if="panel === '学习报告'" class="profile-stack">
          <p class="report-summary">
            累计作答 {{ totals.attempts }} 次，答对 {{ totals.passes }} 次。共学习
            {{ Object.keys(days).length }} 天，当前还有 {{ missed }} 道错题待复习。
          </p>
          <template v-if="plan.length">
            <h3>今日复习计划</h3>
            <small>优先复习薄弱考点，每组最多 5 道错题，再练 2 道新题。</small>
            <div v-for="g in plan" :key="g.name" class="plan-card">
              <div>
                <b>{{ g.name }}</b>
                <small>已练 {{ g.attempted }} 题 · 仍有 {{ g.wrong }} 道错题</small>
              </div>
              <button class="outline-btn" @click="startPlan(g)">
                复习这组 {{ g.questions.length }} 题
              </button>
            </div>
          </template>
          <template v-if="subjectStats.length">
            <h3>学科掌握情况</h3>
            <div v-for="s in subjectStats" :key="s.subject" class="bar-card">
              <div class="bar-head">
                <b>{{ s.subject }}</b>
                <small>最近正确率 {{ s.rate }}% · {{ s.wrong }} 道待复习</small>
              </div>
              <div class="progress-track">
                <i :style="{ width: s.rate + '%' }" />
              </div>
            </div>
          </template>
          <template v-if="bankReport.length">
            <h3>题库练习进度</h3>
            <div v-for="b in bankReport" :key="b.id" class="bank-progress">
              <b>{{ b.name }}</b>
              <small>已练 {{ b.count }}/{{ b.total }} 题 · 待复习 {{ b.wrong }} 题</small>
            </div>
          </template>
          <p v-if="!bankReport.length" class="empty-note">
            完成练习后，这里会显示各题库的学习记录。
          </p>
          <button v-if="missed" class="primary full-btn" @click="reviewWrong">
            复习错题 · {{ missed }} 题
          </button>
        </div>

        <div v-else-if="panel === '使用帮助'" class="faq-list">
          <details v-for="item in faqs" :key="item.q" class="faq-item">
            <summary>{{ item.q }}</summary>
            <p>{{ item.a }}</p>
          </details>
        </div>

        <div v-else-if="panel === '设置'" class="profile-stack">
          <button class="setting-row" @click="changeDate">
            <CalendarDays />考研日期<small>{{ target || '未设置' }}</small>
          </button>
          <button class="setting-row" :aria-pressed="dark" @click="emit('theme')">
            <Sun v-if="dark" /><Moon v-else />深色模式<small>{{
              dark ? '已开启' : '已关闭'
            }}</small>
          </button>
          <button class="setting-row" @click="open('主题颜色')">
            <PaletteIcon />主题颜色<small>{{ paletteName }}</small>
          </button>
          <div class="backup-box"><BackupTools /></div>
        </div>

        <div v-else-if="panel === '主题颜色'" class="profile-stack">
          <small class="palette-tip">
            点击色卡立即切换整套主题颜色：主色、按钮、背景、卡片、边框、聊天气泡与深色模式会一起更换，并自动保存在本机。
          </small>
          <div class="palette-grid" role="group" aria-label="主题颜色选择">
            <button
              v-for="item in paletteList"
              :key="item.id"
              type="button"
              class="palette-card"
              :aria-pressed="activePalette === item.id"
              @click="choosePalette(item.id)"
            >
              <span class="palette-dots" aria-hidden="true">
                <i v-for="(c, idx) in item.swatches" :key="idx" :style="{ background: c }" />
              </span>
              <b>{{ item.name }}</b>
              <small>{{ item.desc }}</small>
            </button>
          </div>
        </div>

        <div v-else-if="panel === '注销账号'" class="profile-stack">
          <div class="warn-card">
            <b>永久删除账号「{{ user.nickname }}」？</b>
            <p>
              将删除该账号在本机的全部答题记录、错题、收藏、自定义题库与对话，无法恢复；其他本机账号不受影响。
            </p>
          </div>
          <label class="field-label">
            输入登录账号「{{ user.username }}」确认
            <input v-model="confirmUsername" autocomplete="off" aria-label="确认注销账号名" />
          </label>
          <p v-if="error" role="alert">{{ error }}</p>
          <button
            class="danger-btn full-btn"
            :disabled="confirmUsername.trim() !== user.username || removing"
            @click="removeAccount"
          >
            永久注销本机账号
          </button>
        </div>

        <div v-else-if="panel === '退出登录'" class="profile-stack">
          <p class="logout-tip">
            退出后将回到登录页面。本机学习记录会保留，下次使用「{{
              user.username
            }}」登录即可继续学习。
          </p>
          <p v-if="error" role="alert">{{ error }}</p>
          <div class="dialog-btn-row">
            <button @click="dialog?.close()">取消</button>
            <button class="primary" @click="logout">确认退出</button>
          </div>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.profile {
  overflow-wrap: anywhere;
  grid-template-columns: minmax(0, 1fr);
  display: grid;
  gap: 15px;
}
.identity {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
}
.identity-avatar {
  background: var(--light);
  color: var(--green);
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.identity-avatar svg {
  width: 32px;
  height: 32px;
}
.identity-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.identity-info {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.login-id {
  font-size: 12px;
}
.badge {
  background: var(--light);
  margin-top: 4px;
  padding: 3px 11px;
  min-height: 30px;
  font-size: 12px;
  border-radius: 20px;
  gap: 5px;
  width: fit-content;
}
.badge svg {
  width: 14px;
  height: 14px;
}
.edit-btn {
  width: 40px;
  min-width: 40px;
  border-radius: 50%;
  background: var(--light);
}
.stats-panel h2 {
  margin-bottom: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  text-align: center;
  gap: 8px;
}
.stats strong {
  display: block;
  font-size: 23px;
  line-height: 1.4;
  color: var(--green);
  font-variant-numeric: tabular-nums;
}
.stats div:last-child strong {
  color: var(--amber);
}
.study-days {
  margin-top: 12px;
  font-size: 12px;
  color: var(--muted);
  text-align: center;
}
.coach {
  background: var(--deck-grad);
  color: white;
  border-radius: 18px;
  padding: 18px;
  text-align: left;
  justify-content: space-between;
}
.coach b {
  font-size: 18px;
}
.coach small {
  display: block;
  color: var(--deck-muted);
  font-size: 13px;
  margin-top: 3px;
}
.coach span + span {
  background: var(--deck-btn-bg);
  color: var(--deck-btn-ink);
  border-radius: 24px;
  padding: 6px 11px;
  display: flex;
  align-items: center;
  font-weight: bold;
  font-size: 14px;
  white-space: nowrap;
}
.menu {
  padding-block: 0;
}
.menu button {
  width: 100%;
  justify-content: flex-start;
  color: var(--ink);
  min-height: 58px;
  gap: 15px;
}
.menu button + button {
  border-top: 1px solid var(--border);
}
.menu button svg {
  color: var(--green);
}
.menu button:last-child svg:first-child {
  color: #b34235;
}
.menu button svg:last-child {
  margin-left: auto;
  color: var(--muted);
  width: 17px;
}
.logout-btn {
  width: 100%;
  border: 1px solid var(--border);
  background: var(--surface);
  border-radius: 14px;
  color: #b34235;
  min-height: 50px;
}
.footnote {
  margin-top: 0;
}
.profile-dialog {
  width: min(480px, 94vw);
  max-height: 88dvh;
  padding: 0;
  overflow: hidden;
  display: none;
  flex-direction: column;
}
.profile-dialog[open] {
  display: flex;
}
.profile-dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px 10px;
  flex-shrink: 0;
}
.profile-dialog-head h2 {
  margin: 0;
}
.profile-dialog-head button {
  width: 36px;
  min-width: 36px;
  min-height: 36px;
  border-radius: 50%;
  background: var(--soft);
}
.profile-dialog-body {
  overflow-y: auto;
  padding: 8px 18px calc(22px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  font-size: 14px;
}
.profile-form,
.profile-stack {
  display: grid;
  gap: 14px;
}
.avatar-preview {
  width: 96px;
  height: 96px;
  margin: 6px auto 2px;
  border-radius: 50%;
  background: var(--light);
  color: var(--green);
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 3px solid var(--surface);
  box-shadow: 0 0 0 1px var(--border);
}
.avatar-preview svg {
  width: 48px;
  height: 48px;
}
.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.avatar-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}
.avatar-actions button {
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 0 14px;
  min-height: 38px;
  font-size: 13px;
}
.avatar-tip {
  display: block;
  text-align: center;
  color: var(--muted);
  font-size: 12px;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
.preset-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}
.preset-row button {
  min-width: 0;
  min-height: 44px;
  border-radius: 12px;
  color: var(--green);
}
.preset-row button[aria-pressed='true'] {
  background: var(--light);
  box-shadow: inset 0 0 0 2px var(--green);
}
.preset-row svg {
  width: 22px;
}
.field-label {
  display: block;
  font-size: 14px;
  font-weight: 600;
}
.dialog-btn-row {
  display: flex;
  gap: 12px;
  margin-top: 6px;
}
.dialog-btn-row > button {
  flex: 1;
  border: 1px solid var(--border);
  border-radius: 12px;
}
.dialog-btn-row > button.primary {
  background: var(--btn);
  color: #fff;
  border-color: var(--btn);
}
.plan-card,
.bar-card,
.bank-progress {
  background: var(--soft);
  border-radius: 12px;
  padding: 12px;
  display: grid;
  gap: 8px;
}
.plan-card b,
.bank-progress b {
  display: block;
}
.plan-card small,
.bank-progress small {
  display: block;
  font-size: 12px;
}
.bar-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px;
}
.bar-head small {
  font-size: 12px;
}
.progress-track {
  height: 7px;
  border-radius: 4px;
  background: var(--border);
  overflow: hidden;
}
.progress-track i {
  display: block;
  height: 100%;
  background: var(--btn);
  border-radius: 4px;
}
.outline-btn {
  border: 1px solid var(--border);
  background: var(--surface);
  border-radius: 10px;
  font-size: 13px;
}
.report-summary {
  line-height: 1.8;
  background: var(--light);
  padding: 12px 14px;
  border-radius: 12px;
}
.full-btn {
  width: 100%;
}
.faq-list {
  display: grid;
  gap: 10px;
}
.faq-item {
  background: var(--soft);
  border-radius: 12px;
  padding: 10px 14px;
}
.faq-item summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--green);
  line-height: 1.5;
}
.faq-item p {
  margin-top: 8px;
  line-height: 1.75;
  color: var(--ink);
  font-size: 13px;
}
.setting-row {
  width: 100%;
  justify-content: flex-start;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 0 12px;
  color: var(--ink);
}
.setting-row small {
  margin-left: auto;
}
.backup-box {
  display: grid;
  gap: 10px;
  background: var(--soft);
  padding: 12px;
  border-radius: 12px;
}
.backup-box :deep(.row) {
  gap: 10px;
}
.backup-box :deep(.row button) {
  flex: 1;
  border: 1px solid var(--border);
  background: var(--surface);
  border-radius: 10px;
  font-size: 13px;
}
.warn-card {
  background: #fff5f1;
  border: 1px solid #f0c5bc;
  border-radius: 12px;
  padding: 12px 14px;
  color: #8f2e22;
}
.warn-card p {
  font-size: 13px;
  margin-top: 6px;
  line-height: 1.7;
}
.dark .warn-card {
  background: #492a28;
  border-color: #7d433c;
  color: #ffb5a8;
}
.danger-btn {
  background: #b34235;
  color: #fff;
  border-radius: 12px;
  min-height: 48px;
  font-weight: 600;
}
.danger-btn:disabled {
  opacity: 0.42;
}
.logout-tip {
  line-height: 1.8;
}
.empty-note {
  color: var(--muted);
  text-align: center;
  padding: 12px 0;
}
@media (max-width: 365px) {
  .identity {
    gap: 10px;
    padding: 14px;
  }
  .identity-avatar {
    width: 52px;
    height: 52px;
  }
  .stats strong {
    font-size: 19px;
  }
  .coach {
    padding: 14px;
  }
}
.palette-tip {
  color: var(--muted);
  line-height: 1.6;
}
.palette-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.palette-card {
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 14px;
  border-radius: 16px;
  background: var(--surface);
  border: 1.5px solid var(--border);
  color: var(--ink);
  min-height: 0;
  text-align: left;
}
.palette-card b {
  font-size: 16px;
}
.palette-card small {
  color: var(--muted);
  font-size: 12px;
}
.palette-card[aria-pressed='true'] {
  border-color: var(--green);
  background: var(--light);
  box-shadow: inset 0 0 0 1px var(--green);
}
.palette-dots {
  display: flex;
  gap: 6px;
  margin-bottom: 4px;
}
.palette-dots i {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
</style>
