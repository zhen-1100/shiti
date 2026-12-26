import * as browser from './storage'
import * as server from './webStorage'
import { web } from './web'

export const {
  load,
  submit,
  submitBatch,
  addBank,
  deleteBank,
  bookmark,
  removeWrong,
  saveDraft,
  clearDraft,
  loadChat,
  writeChat,
  exportProgress,
  restoreProgress,
} = web ? server : browser
