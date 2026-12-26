import { web, user, save } from './web'
import { examBanks } from './papers'
import { currentUser, scope } from './auth/session'
import { computed, onMounted, onUnmounted, shallowRef, ref } from 'vue'
import type { Bank } from './bank'
import { grade, type Question, type RecordEntry } from './quiz'
import {
  addBank,
  bookmark,
  clearDraft,
  deleteBank,
  load,
  removeWrong,
  saveDraft,
  submit,
  submitBatch,
} from './learning'
import {
  buildReport,
  dayKey,
  type Draft,
  type GradingMode,
  type PageState,
  type SessionReport,
} from './study'

export interface StartOptions {
  index?: number
  grading?: GradingMode
  // 从年份入口进入的整卷年份；仅用于报告页决定是否显示 300 分制总分。
  annual?: number
}

export function usePractice() {
  const records = ref<Record<string, RecordEntry>>({})
  const marks = ref<string[]>([])
  const removedWrong = ref<string[]>([])
  const removedSet = computed(() => new Set(removedWrong.value))
  const groups = shallowRef<Bank[]>([...examBanks])
  const all = computed(() => groups.value.flatMap((b) => b.questions))
  const indexed = computed(() => new Map(all.value.map((q) => [q.id, q])))
  const elapsed = ref(web ? user?.elapsed ?? 0 : Number(localStorage.getItem(scope + 'elapsed')) || 0)
  const days = ref<Record<string, string[]>>({})
  const today = ref(dayKey(new Date()))
  const draft = ref<Draft>()
  const seconds = ref(0)
  const timer = window.setInterval(() => {
    today.value = dayKey(new Date())
    if (active.value.length && !finished.value && !document.hidden) {
      seconds.value++
      elapsed.value++
      if (web) {
        void save('settings', { seconds: 1 }).catch(() => {
          warning.value = '学习时长保存失败，请检查本地服务。'
        })
      } else localStorage.setItem(scope + 'elapsed', String(elapsed.value))
    }
  }, 1000)
  onUnmounted(() => window.clearInterval(timer))

  async function importBank(bank: Bank) {
    await addBank(bank)
    groups.value = [...groups.value, bank]
  }
  async function removeBank(bank: Bank) {
    await deleteBank(bank.id)
    groups.value = groups.value.filter((b) => b.id !== bank.id)
    const removed = new Set(bank.questions.map((q) => q.id))
    if (draft.value?.ids.some((id) => removed.has(id))) draft.value = undefined
    if (active.value.some((q) => removed.has(q.id))) resetSession()
    marks.value = marks.value.filter((id) => !removed.has(id))
    removedWrong.value = removedWrong.value.filter((id) => !removed.has(id))
    for (const id of removed) delete records.value[id]
    for (const day of Object.keys(days.value)) {
      const ids = days.value[day].filter((k) => !removed.has(k))
      if (ids.length) days.value[day] = ids
      else delete days.value[day]
    }
  }

  // 最近一次做对的错题立即移出待复习列表；手动移除的错题在下次作答后恢复自动状态。
  const wrong = computed(() =>
    all.value.filter(
      (q) => records.value[q.id]?.lastCorrect === false && !removedSet.value.has(q.id),
    ),
  )
  const saved = computed(() => {
    const ids = new Set(marks.value)
    return all.value.filter((q) => ids.has(q.id))
  })
  const totals = computed(() =>
    Object.values(records.value).reduce(
      (sum, r) => ({ attempts: sum.attempts + r.attempts, passes: sum.passes + r.passes }),
      { attempts: 0, passes: 0 },
    ),
  )

  const ready = ref(false)
  const warning = ref('')
  const active = ref<Question[]>([])
  const heading = ref('')
  const annualYear = ref<number | undefined>(undefined)
  const position = ref(0)
  const pages = ref<Record<string, PageState>>({})
  const reading = ref(false)
  const grading = ref<GradingMode>('practice')
  const finished = ref(false)
  const reviewOnly = ref(false)
  const report = ref<SessionReport>()
  const reportGrading = ref<GradingMode>('practice')
  // 兼容旧版只保存前缀总分、没有逐题选项的草稿。
  const legacyCount = ref(0),
    legacyScore = ref(0)
  const gradedCount = computed(
    () => Object.values(pages.value).filter((p) => p.result !== null).length,
  )
  const answered = computed(() => legacyCount.value + gradedCount.value)
  const selectedCount = computed(
    () => active.value.filter((q) => pages.value[q.id]?.picks.length).length + legacyCount.value,
  )
  const full = computed(
    () => !!active.value.length && legacyCount.value + gradedCount.value >= active.value.length,
  )
  const current = computed(() => active.value[position.value])
  const oldPage = computed(() => position.value < legacyCount.value)
  const picks = computed<number[]>(() =>
    current.value ? [...(pages.value[current.value.id]?.picks ?? [])] : [],
  )
  const reveal = computed<boolean | null>(() =>
    current.value ? (pages.value[current.value.id]?.result ?? null) : null,
  )
  const shown = computed(
    () => reading.value || reviewOnly.value || oldPage.value || reveal.value !== null,
  )
  const busy = ref(false)
  const letters = 'ABCDEFG'

  onMounted(async () => {
    if (!currentUser.value) {
      ready.value = true
      return
    }
    try {
      const data = await load()
      groups.value = [...groups.value, ...data.imported]
      days.value = Object.fromEntries(data.history.map((day) => [day.date, day.ids]))
      records.value = Object.fromEntries(data.results.map((r) => [r.id, r]))
      marks.value = data.bookmarks
      removedWrong.value = data.removed
      const last = data.last
      if (last) {
        const available = (id: string) => indexed.value.has(id)
        if (last.ids.every(available)) draft.value = last
        else if (last.pages && !last.legacyCount) {
          const ids = last.ids.filter(available)
          const filtered = Object.fromEntries(
            Object.entries(last.pages).filter(([id]) => available(id)),
          )
          const done = Object.values(filtered).filter((p) => p.result !== null)
          const next = ids.findIndex((id) => filtered[id]?.result == null)
          if (ids.length && next >= 0)
            draft.value = {
              ...last,
              ids,
              index: next,
              pages: filtered,
              answered: done.length,
              score: done.filter((p) => p.result).length,
            }
        } else {
          const ids = last.ids.slice(last.index).filter(available)
          if (ids.length)
            draft.value = {
              title: last.title,
              ids,
              index: 0,
              score: 0,
              seconds: 0,
              picks: ids[0] === last.ids[last.index] ? last.picks : [],
              grading: last.grading,
              annual: last.annual,
            }
        }
      }
    } catch {
      warning.value = web ? '学习记录加载失败，请检查本地服务并刷新。' : '本机存储不可用，请允许应用存储数据后重试。'
    } finally {
      ready.value = true
    }
  })

  function select(index: number) {
    position.value = Math.max(0, Math.min(index, active.value.length - 1))
    window.scrollTo(0, 0)
  }
  function resetSession() {
    active.value = []
    heading.value = ''
    annualYear.value = undefined
    position.value = 0
    pages.value = {}
    reading.value = false
    grading.value = 'practice'
    finished.value = false
    reviewOnly.value = false
    report.value = undefined
    seconds.value = legacyScore.value = legacyCount.value = 0
  }
  function start(name: string, list: Question[], options: StartOptions = {}) {
    if (!list.length) return
    heading.value = name
    annualYear.value = options.annual
    active.value = [...list]
    pages.value = {}
    seconds.value = legacyScore.value = legacyCount.value = 0
    reading.value = false
    grading.value = options.grading ?? 'practice'
    finished.value = false
    reviewOnly.value = false
    report.value = undefined
    select(options.index ?? 0)
    pause()
  }
  function nextOpen(states = pages.value) {
    const n = active.value.length
    for (let offset = 1; offset <= n; offset++) {
      const i = (position.value + offset) % n
      if (i >= legacyCount.value && states[active.value[i].id]?.result == null) return i
    }
    return -1
  }
  function snapshot(index = position.value, source = pages.value): Draft {
    const states = JSON.parse(JSON.stringify(source)) as Record<string, PageState>
    return {
      title: heading.value,
      ids: active.value.map((q) => q.id),
      index: Math.max(0, Math.min(index, active.value.length - 1)),
      pages: states,
      picks: states[active.value[index]?.id ?? '']?.picks ?? [],
      score: legacyScore.value + Object.values(states).filter((p) => p.result).length,
      answered: legacyCount.value + Object.values(states).filter((p) => p.result !== null).length,
      seconds: seconds.value,
      reading: reading.value,
      grading: grading.value,
      annual: annualYear.value,
      legacyCount: legacyCount.value,
      legacyScore: legacyScore.value,
    }
  }
  function pause() {
    if (!active.value.length || busy.value || finished.value || reviewOnly.value) return
    if (!reading.value && grading.value === 'practice' && full.value) return
    const data = snapshot(
      !reading.value && grading.value === 'practice' && shown.value && nextOpen() >= 0
        ? nextOpen()
        : position.value,
    )
    draft.value = data
    saveDraft(data).catch(() => {
      warning.value = '未能保存答题进度。'
    })
  }
  function jump(index: number) {
    if (busy.value || index < 0 || index >= active.value.length) return
    select(index)
    pause()
  }
  function changeMode() {
    if (busy.value || reviewOnly.value || finished.value) return
    reading.value = !reading.value
    pause()
  }
  function changeGrading(mode: GradingMode) {
    if (busy.value || reading.value || reviewOnly.value || finished.value) return
    grading.value = mode
    pause()
  }
  function resume() {
    const d = draft.value
    if (!d) return
    const list = d.ids.flatMap((id) => {
      const q = indexed.value.get(id)
      return q ? [q] : []
    })
    if (!list.length) return
    start(d.title, list, { annual: d.annual })
    legacyCount.value = Math.min(list.length - 1, d.legacyCount ?? (d.pages ? 0 : d.index))
    legacyScore.value = d.legacyScore ?? (d.pages ? 0 : d.score)
    pages.value = d.pages
      ? { ...d.pages }
      : { [list[d.index].id]: { picks: [...d.picks], result: null } }
    reading.value = !!d.reading
    grading.value = d.grading ?? 'practice'
    seconds.value = d.seconds
    select(d.index)
    pause()
  }
  function leave() {
    if (finished.value || reviewOnly.value) void clearDraft().catch(() => {})
    else pause()
    resetSession()
  }
  function onVisibility() {
    today.value = dayKey(new Date())
    if (document.hidden) pause()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', pause)
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', pause)
  })

  function toggle(index: number) {
    if (shown.value || busy.value || !current.value) return
    const old = picks.value
    const has = old.includes(index)
    const nextPicks =
      current.value.correct.length === 1
        ? [index]
        : has
          ? old.filter((i) => i !== index)
          : [...old, index]
    pages.value[current.value.id] = { picks: nextPicks, result: null }
    pause()
  }
  async function saveMark() {
    if (busy.value || !current.value) return
    const id = current.value.id
    const enabled = !marks.value.includes(id)
    busy.value = true
    try {
      await bookmark(id, enabled)
      marks.value = enabled ? [...marks.value, id] : marks.value.filter((m) => m !== id)
      warning.value = ''
    } catch {
      warning.value = '未能保存收藏，请重试。'
    } finally {
      busy.value = false
    }
  }

  async function finishReport() {
    const items = active.value.map((q, i) => ({
      q,
      picks: [...(pages.value[q.id]?.picks ?? [])],
      result:
        i < legacyCount.value
          ? (pages.value[q.id]?.result ?? true)
          : (pages.value[q.id]?.result ?? null),
      legacy: i < legacyCount.value,
    }))
    report.value = buildReport(items, seconds.value, legacyScore.value, annualYear.value)
    reportGrading.value = grading.value
    finished.value = true
    reviewOnly.value = false
    draft.value = undefined
    await clearDraft().catch(() => {})
    window.scrollTo(0, 0)
  }

  async function advance() {
    if (busy.value || !current.value) return
    if (reviewOnly.value) {
      if (position.value + 1 < active.value.length) jump(position.value + 1)
      else {
        reviewOnly.value = false
        finished.value = true
        window.scrollTo(0, 0)
      }
      return
    }
    if (reading.value) {
      if (position.value + 1 < active.value.length) jump(position.value + 1)
      else leave()
      return
    }
    if (grading.value === 'exam') {
      if (position.value + 1 < active.value.length) jump(position.value + 1)
      return
    }
    if (full.value) {
      busy.value = true
      try {
        await finishReport()
      } finally {
        busy.value = false
      }
      return
    }
    if (shown.value) {
      const next = nextOpen()
      if (next >= 0) jump(next)
      return
    }
    if (!picks.value.length) return
    busy.value = true
    const q = current.value
    const id = q.id
    try {
      // 只在待保存的草稿里预判。提交成功后再显示结果，保证此时刷新可读到记录。
      const choices = [...picks.value]
      const staged = { ...pages.value, [id]: { picks: choices, result: grade(q, choices) } }
      const nextIndex = nextOpen(staged)
      const next = nextIndex >= 0 ? snapshot(nextIndex, staged) : null
      const { result: row, day } = await submit(q, choices, next)
      draft.value = next ?? undefined
      today.value = day.date
      days.value[day.date] = day.ids
      pages.value[id] = { picks: choices, result: row.lastCorrect }
      records.value[row.id] = row
      removedWrong.value = removedWrong.value.filter((k) => k !== id)
      warning.value = ''
    } catch {
      warning.value = '答题记录未保存，请重试。'
    } finally {
      busy.value = false
    }
  }

  // 答题卡交卷：练习模式下只补判未提交的已选题；模考模式下统一判分，未作答题不进错题本。
  async function submitExam() {
    if (busy.value || !active.value.length) return
    busy.value = true
    pause()
    try {
      const pending = active.value.flatMap((q, i) => {
        const state = pages.value[q.id]
        if (i < legacyCount.value || (state && state.result !== null)) return []
        const chosen = state?.picks ?? []
        return chosen.length ? [{ q, picks: chosen }] : []
      })
      const { records: savedRecords, days: savedDays } = await submitBatch(pending)
      records.value = { ...records.value, ...savedRecords }
      for (const [date, ids] of Object.entries(savedDays)) days.value[date] = ids
      today.value = dayKey(new Date())
      removedWrong.value = removedWrong.value.filter((id) => !pending.some((p) => p.q.id === id))
      pages.value = Object.fromEntries(
        active.value.map((q, i) => {
          const chosen = pages.value[q.id]?.picks ?? []
          return [
            q.id,
            {
              picks: [...chosen],
              result:
                i < legacyCount.value
                  ? (pages.value[q.id]?.result ?? null)
                  : chosen.length
                    ? savedRecords[q.id]?.lastCorrect ?? grade(q, chosen)
                    : null,
            },
          ]
        }),
      )
      warning.value = ''
      await finishReport()
    } catch {
      warning.value = '交卷保存失败，已为你保留本机草稿，请重试交卷。'
    } finally {
      busy.value = false
    }
  }

  function viewReview() {
    if (!report.value) return
    finished.value = false
    reviewOnly.value = true
    reading.value = false
    select(0)
  }
  function showReport() {
    if (!report.value) return
    reviewOnly.value = false
    finished.value = true
    window.scrollTo(0, 0)
  }

  async function dismissWrong(id: string) {
    try {
      await removeWrong(id)
      removedWrong.value = removedWrong.value.includes(id)
        ? removedWrong.value
        : [...removedWrong.value, id]
      warning.value = ''
    } catch {
      warning.value = '未能移出错题，请重试。'
    }
  }

  return {
    groups,
    elapsed,
    days,
    today,
    draft,
    resume,
    leave,
    seconds,
    importBank,
    removeBank,
    records,
    marks,
    wrong,
    saved,
    totals,
    ready,
    warning,
    active,
    heading,
    annualYear,
    position,
    correctCount: computed(
      () => legacyScore.value + Object.values(pages.value).filter((p) => p.result === true).length,
    ),
    pages,
    answered,
    selectedCount,
    reading,
    grading,
    finished,
    reviewOnly,
    report,
    reportGrading,
    shown,
    oldPage,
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
  }
}
