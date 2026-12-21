import { computed, onMounted, ref } from 'vue'
import { banks } from './banks'
import type { Question, RecordEntry } from './quiz'
import { bookmark, load, submit } from './storage'

export function usePractice() {
  const records = ref<Record<string, RecordEntry>>({})
  const marks = ref<string[]>([])
  const all = banks.flatMap((b) => b.questions)
  const wrong = computed(() => all.filter((q) => records.value[q.id]?.lastCorrect === false))
  const saved = computed(() => all.filter((q) => marks.value.includes(q.id)))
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
  const position = ref(0)
  const correctCount = ref(0)
  const current = computed(() => active.value[position.value])
  const subject = computed(() =>
    banks.find((b) => b.questions.some((q) => q.id === current.value?.id)),
  )
  const picks = ref<number[]>([])
  const reveal = ref<boolean | null>(null)
  const busy = ref(false)
  const hint = ref(false)
  const letters = 'ABCDEFG'

  onMounted(async () => {
    try {
      const [results, bookmarks] = await load()
      records.value = Object.fromEntries(results.map((r) => [r.id, r]))
      marks.value = bookmarks
    } catch {
      warning.value = '本机存储不可用，请允许网站存储数据后刷新。'
    } finally {
      ready.value = true
    }
  })
  function resetQuestion() {
    hint.value = false
    picks.value = []
    reveal.value = null
    window.scrollTo(0, 0)
  }
  function start(name: string, list: Question[]) {
    heading.value = name
    active.value = [...list]
    position.value = 0
    correctCount.value = 0
    resetQuestion()
  }
  function toggle(index: number) {
    if (reveal.value !== null || busy.value) return
    const has = picks.value.includes(index)
    if (current.value.correct.length === 1) picks.value = [index]
    else picks.value = has ? picks.value.filter((i) => i !== index) : [...picks.value, index]
  }
  async function saveMark() {
    if (busy.value) return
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
  async function advance() {
    if (busy.value || !picks.value.length) return
    if (reveal.value !== null) {
      position.value++
      resetQuestion()
      return
    }
    busy.value = true
    try {
      const row = await submit(current.value, picks.value)
      records.value[row.id] = row
      reveal.value = row.lastCorrect
      correctCount.value += Number(row.lastCorrect)
      warning.value = ''
    } catch {
      warning.value = '答题记录未保存，请重试。'
    } finally {
      busy.value = false
    }
  }
  return {
    records,
    marks,
    wrong,
    saved,
    totals,
    ready,
    warning,
    active,
    heading,
    position,
    correctCount,
    current,
    subject,
    picks,
    reveal,
    busy,
    hint,
    letters,
    start,
    toggle,
    saveMark,
    advance,
  }
}
