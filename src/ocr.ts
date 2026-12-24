import { createWorker, OEM, PSM } from 'tesseract.js'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'
import coreUrl from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'
export async function newReader() {
  const worker = await createWorker('chi_sim+eng', OEM.LSTM_ONLY, {
    langPath: new URL('./ocr', location.href).href,
    workerPath: new URL(workerUrl, location.href).href,
    corePath: new URL(coreUrl, location.href).href,
    cacheMethod: 'none',
    gzip: false,
    workerBlobURL: false,
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: '200' })
  } catch (e) {
    await worker.terminate()
    throw e
  }
  return worker
}
export async function photo(file: File) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  try {
    const ratio = Math.min(2, 2400 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * ratio)
    canvas.height = Math.round(bitmap.height * ratio)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    bitmap.close()
  }
}
