export type BackAction =
  'close-dialog' | 'show-report' | 'leave-practice' | 'go-home' | 'confirm-exit' | 'exit-app'

export interface BackDeps {
  closeTopDialog(): boolean
  inPractice(): boolean
  inReview(): boolean
  currentTab(): string
  leavePractice(): void
  showReport(): void
  goHome(): void
  showToast(message: string): void
  minimizeApp(): void
  now?: () => number
}

// 安卓返回键与侧滑返回统一处理：弹窗 > 回顾解析返回报告 > 退出练习并保留草稿 > 回首页 > 连按两次最小化。
export function createBackHandler(deps: BackDeps) {
  const now = deps.now ?? (() => Date.now())
  let lastExitPress = 0
  const intervalMs = 2000

  function handleBack(): BackAction {
    if (deps.closeTopDialog()) return 'close-dialog'
    if (deps.inPractice()) {
      const reviewing = deps.inReview()
      if (reviewing) deps.showReport()
      else deps.leavePractice()
      return reviewing ? 'show-report' : 'leave-practice'
    }
    if (deps.currentTab() !== '首页') {
      deps.goHome()
      return 'go-home'
    }
    const time = now()
    if (time - lastExitPress < intervalMs) {
      lastExitPress = 0
      deps.minimizeApp()
      return 'exit-app'
    }
    lastExitPress = time
    deps.showToast('再按一次退出拾题')
    return 'confirm-exit'
  }

  return { handleBack }
}

export function closeTopOpenDialog(): boolean {
  const dialogs = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'))
  const top = dialogs.at(-1)
  if (!top) return false
  top.close()
  return true
}
