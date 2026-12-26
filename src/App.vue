<script setup lang="ts">
import UpdateDialog from './components/UpdateDialog.vue'
import PaperTools from './components/PaperTools.vue'
import QuestionPage from './components/QuestionPage.vue'
import SwipePages from './components/SwipePages.vue'
import ResultView from './views/ResultView.vue'
import LoginView from './views/LoginView.vue'
import TutorDialog from './components/TutorDialog.vue'
import { nextTick, onMounted, onUnmounted, ref, watch, computed } from 'vue'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import type { PluginListenerHandle } from '@capacitor/core'
import {
  House,
  NotebookPen,
  CircleX,
  Star,
  UserRound,
  LayoutGrid,
  ArrowRight,
} from 'lucide-vue-next'
import ProfileView from './views/ProfileView.vue'
import BankView from './views/BankView.vue'
import HomeView from './views/HomeView.vue'
import QuestionList from './components/QuestionList.vue'
import { usePractice, type StartOptions } from './usePractice'
import type { Question } from './quiz'
import { web, user, save } from './web'
import { currentUser, scope } from './auth/session'
import { paletteMeta, paletteStorageKey } from './palettes'
import { activePalette } from './paletteState'
import { wrongOnDay, offsetDay, type GradingMode } from './study'
import { closeTopOpenDialog, createBackHandler } from './navigation/back'

const {
  records,
  marks,
  wrong,
  saved,
  totals,
  elapsed,
  ready,
  warning,
  active,
  heading,
  annualYear,
  position,
  pages,
  reading,
  grading,
  finished,
  reviewOnly,
  report,
  reportGrading,
  shown,
  legacyCount,
  full,
  jump,
  changeMode,
  changeGrading,
  current,
  picks,
  reveal,
  busy,
  letters,
  start,
  toggle,
  saveMark,
  advance,
  submitExam,
  viewReview,
  showReport,
  dismissWrong,
  groups,
  days,
  today,
  draft,
  resume,
  leave,
  importBank,
  removeBank,
} = usePractice()

type TabName = '首页' | '刷题' | '错题' | '收藏' | '我的'
const tabs: { name: TabName; icon: typeof House }[] = [
  { name: '首页', icon: House },
  { name: '刷题', icon: NotebookPen },
  { name: '错题', icon: CircleX },
  { name: '收藏', icon: Star },
  { name: '我的', icon: UserRound },
]
const tab = ref<TabName>('首页')
const originTab = ref<TabName>('首页')
const bank = ref<InstanceType<typeof BankView>>()
const paperTools = ref<InstanceType<typeof PaperTools>>()

const dateDialog = ref<HTMLDialogElement>()
const target = ref(web ? user?.target ?? '' : localStorage.getItem(scope + 'target') ?? '')
const input = ref('')
const dark = ref(localStorage.getItem('shiti:theme') === 'dark')
const backToast = ref('')
let toastTimer: number | undefined

const dailyPool = computed(() => {
  const exams = groups.value.filter((b) => b.id.startsWith('exam-'))
  const recent = exams
    .flatMap((b) => b.questions)
    .filter((q) => records.value[q.id])
    .sort((a, b) => records.value[b.id].at - records.value[a.id].at)[0]
  const focus = exams.find((b) => b.questions.some((q) => q.id === recent?.id))
  return [...new Set([...wrong.value, ...(focus ?? groups.value[0]).questions])]
})
const yesterdayWrong = computed(() =>
  wrongOnDay(wrong.value, records.value, offsetDay(today.value, -1)),
)
const primaryLabel = computed(() => {
  if (reviewOnly.value)
    return position.value + 1 === active.value.length ? '返回成绩报告' : '下一题'
  if (reading.value) return position.value + 1 === active.value.length ? '结束背题' : '下一题'
  if (grading.value === 'exam')
    return position.value + 1 === active.value.length ? '去交卷' : '下一题'
  if (!shown.value) return '确认答案'
  return full.value ? '查看结果' : '下一题'
})
const primaryDisabled = computed(() => {
  if (busy.value) return true
  if (reviewOnly.value || reading.value || grading.value === 'exam') return false
  return !shown.value && !picks.value.length
})

watch(
  [dark, activePalette],
  ([enabled, pal]) => {
    document.documentElement.classList.toggle('dark', enabled)
    document.documentElement.dataset.palette = pal
    const meta = paletteMeta(pal)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', enabled ? meta.darkPageBg : meta.lightPageBg)
    localStorage.setItem('shiti:theme', enabled ? 'dark' : 'light')
    localStorage.setItem(paletteStorageKey, pal)
    if (Capacitor.isNativePlatform()) {
      SystemBars.setStyle({
        style: enabled ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      }).catch(() => {})
    }
  },
  { immediate: true },
)

function setDate() {
  input.value = target.value >= today.value ? target.value : ''
  dateDialog.value?.showModal()
}
async function confirmDate() {
  try {
    if (web) await save('settings', { target: input.value })
    else localStorage.setItem(scope + 'target', input.value)
    target.value = input.value
  } catch {
    warning.value = '考试日期保存失败，请检查本地服务。'
  }
  dateDialog.value?.close()
}
function go(name: TabName) {
  if (busy.value) return
  if (active.value.length) leave()
  tab.value = name
  window.scrollTo(0, 0)
}
function startPractice(name: string, list: Question[], options?: StartOptions) {
  if (!list.length) return
  if (!active.value.length) originTab.value = tab.value
  start(name, list, options)
}
function leaveToOrigin() {
  leave()
  tab.value = originTab.value
  window.scrollTo(0, 0)
}
function onPrimary() {
  if (busy.value) return
  if (!reviewOnly.value && !reading.value && grading.value === 'exam') {
    if (position.value + 1 === active.value.length) paperTools.value?.openCard()
    else advance()
    return
  }
  advance()
}
function changeGradingMode(mode: GradingMode) {
  changeGrading(mode)
}
async function upload() {
  go('刷题')
  await nextTick()
  bank.value?.openImport()
}

const backHandler = createBackHandler({
  closeTopDialog: closeTopOpenDialog,
  inPractice: () => active.value.length > 0,
  inReview: () => reviewOnly.value,
  currentTab: () => tab.value,
  leavePractice: leaveToOrigin,
  showReport,
  goHome: () => go('首页'),
  showToast: (message) => {
    backToast.value = message
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (backToast.value = ''), 1900)
  },
  minimizeApp: () => {
    if (Capacitor.isNativePlatform()) NativeApp.minimizeApp().catch(() => {})
  },
})

let backListener: PluginListenerHandle | undefined
let disposed = false
function onBackEvent() {
  backHandler.handleBack()
}
onMounted(async () => {
  window.addEventListener('shiti:back', onBackEvent)
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('App')) {
    try {
      const handle = await NativeApp.addListener('backButton', onBackEvent)
      if (disposed) handle.remove()
      else backListener = handle
    } catch {
      // 部分测试环境或不支持返回事件的宿主忽略即可，不影响页面内返回按钮。
    }
  }
})
onUnmounted(() => {
  disposed = true
  window.removeEventListener('shiti:back', onBackEvent)
  backListener?.remove()
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <LoginView v-if="!currentUser" />

  <template v-else>
    <main
      :class="{ practicing: active.length > 0 && !finished, 'result-main': finished && report }"
    >
      <p v-if="warning" class="app-warning" role="alert">{{ warning }}</p>
      <p v-if="!ready" class="app-loading">正在读取练习记录…</p>

      <template v-else-if="!active.length">
        <HomeView
          v-if="tab === '首页'"
          :today="today"
          :target="target"
          :dark="dark"
          :records="records"
          :days="days"
          :totals="totals"
          :draft="draft"
          :wrong="wrong"
          :questions="dailyPool"
          :yesterday-wrong="yesterdayWrong"
          @theme="dark = !dark"
          @set-date="setDate"
          @start="startPractice"
          @resume="resume"
          @browse="go('刷题')"
        />

        <QuestionList
          v-else-if="tab === '错题' || tab === '收藏'"
          :title="tab === '错题' ? '错题本' : '我的收藏'"
          :list="tab === '错题' ? wrong : saved"
          @start="startPractice"
          @browse="go('刷题')"
          @remove="dismissWrong"
        />

        <ProfileView
          v-else-if="tab === '我的'"
          :today="today"
          :target="target"
          :dark="dark"
          :elapsed="elapsed"
          :days="days"
          :totals="totals"
          :groups="groups"
          :records="records"
          @theme="dark = !dark"
          @set-date="setDate"
          @upload="upload"
          @review="go('错题')"
          @start="startPractice"
        />
      </template>

      <ResultView
        v-else-if="finished && report"
        :heading="heading"
        :report="report"
        :grading="reportGrading"
        @redo="(qs) => startPractice('错题重做', qs)"
        @restart="startPractice(heading, active, { annual: annualYear })"
        @leave="leaveToOrigin"
        @review="viewReview"
      />

      <section v-else-if="current" class="exercise paper">
        <PaperTools
          ref="paperTools"
          :list="active"
          :heading="heading"
          :index="position"
          :marked="marks.includes(current.id)"
          :busy="busy"
          :reading="reading"
          :grading="grading"
          :review-only="reviewOnly"
          :legacy="legacyCount"
          :pages="pages"
          @leave="leaveToOrigin"
          @mark="saveMark"
          @jump="jump"
          @mode="changeMode"
          @grading="changeGradingMode"
          @submit="submitExam"
          @report="showReport"
        />
        <SwipePages
          :index="position"
          :count="active.length"
          :busy="busy"
          @jump="jump"
          v-slot="{ index }"
        >
          <QuestionPage
            :current="active[index]"
            :index="index"
            :reading="reading"
            :review="reviewOnly"
            :old-page="index < legacyCount"
            :picks="pages[active[index].id]?.picks ?? []"
            :reveal="pages[active[index].id]?.result ?? null"
            :busy="busy"
            :letters="letters"
            @pick="toggle"
          />
        </SwipePages>
        <div class="paper-actions">
          <button
            class="tool-icon"
            aria-label="答题卡"
            title="答题卡"
            :disabled="busy"
            @click="paperTools?.openCard()"
          >
            <LayoutGrid />
          </button>
          <button class="primary" :disabled="primaryDisabled" @click="onPrimary">
            {{ primaryLabel }}<ArrowRight :size="18" />
          </button>
        </div>
        <TutorDialog
          :key="current.id + (shown ? '/review' : '/hint')"
          :q="current"
          :picks="picks"
          :revealed="shown"
        />
      </section>

      <KeepAlive>
        <BankView
          v-if="ready && !active.length && tab === '刷题'"
          :groups="groups"
          :records="records"
          ref="bank"
          :add="importBank"
          :remove-bank="removeBank"
          @start="startPractice"
        />
      </KeepAlive>

      <TutorDialog v-if="ready && (!active.length || finished)" />
      <nav v-if="!active.length" class="tab-bar" aria-label="主导航">
        <button
          v-for="item in tabs"
          :key="item.name"
          :aria-current="tab === item.name ? 'page' : undefined"
          @click="go(item.name)"
        >
          <component :is="item.icon" />{{ item.name }}
        </button>
      </nav>
    </main>

    <dialog ref="dateDialog" aria-label="选择考研日期">
      <form @submit.prevent="confirmDate">
        <h2>设置考研日期</h2>
        <label
          >目标考试日<input type="date" required :min="today" max="2099-12-31" v-model="input"
        /></label>
        <div class="actions">
          <button type="button" @click="dateDialog?.close()">取消</button
          ><button class="primary">保存</button>
        </div>
      </form>
    </dialog>

    <UpdateDialog />
    <div v-if="backToast" class="back-toast" role="status">{{ backToast }}</div>
  </template>
</template>

<style scoped>
.app-warning {
  margin: 12px 16px 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: #fff5f1;
  font-size: 13px;
}
.dark .app-warning {
  background: #492a28;
}
.app-loading {
  padding: 60px 20px;
  text-align: center;
  color: var(--muted);
}
.back-toast {
  position: fixed;
  left: 50%;
  bottom: calc(96px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  transform: translateX(-50%);
  background: #1a322ddd;
  color: #fff;
  padding: 9px 18px;
  border-radius: 22px;
  font-size: 13px;
  z-index: 60;
  pointer-events: none;
  white-space: nowrap;
  box-shadow: 0 4px 16px #0003;
}
</style>
