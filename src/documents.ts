import { unzipSync, strFromU8 } from 'fflate'

async function readDocx(file: File) {
  const entry = 'word/document.xml'
  const bytes = new Uint8Array(await file.arrayBuffer())
  const data = unzipSync(bytes, { filter: (f) => f.name === entry && f.originalSize < 12_000_000 })[
    entry
  ]
  if (!data) throw Error('未找到 Word 正文，或文档过大。')
  const doc = new DOMParser().parseFromString(strFromU8(data), 'application/xml')
  if (doc.querySelector('parsererror')) throw Error('Word 正文解析失败。')
  // 保留段落内 <w:t> 文本顺序，同时把制表符 <w:tab/> 与换行符 <w:br/> 转成空格，避免选项首尾被直接粘连。
  const paraText = (p: Element): string => {
    let out = ''
    const walk = (node: Node) => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType !== 1) continue
        const el = child as Element
        if (el.localName === 't') out += el.textContent ?? ''
        else if (el.localName === 'tab' || el.localName === 'br' || el.localName === 'cr')
          out += ' '
        else walk(el)
      }
    }
    walk(p)
    return out
  }
  return Array.from(doc.getElementsByTagNameNS('*', 'p'), paraText).join('\n')
}
type Recognize = (canvas: HTMLCanvasElement, page: number, count: number) => Promise<string>
async function readPdf(file: File, recognize: Recognize, signal?: AbortSignal) {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc = (
    await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  ).default
  const task = pdf.getDocument({ data: await file.arrayBuffer(), useSystemFonts: true })
  try {
    const doc = await task.promise
    if (doc.numPages > 150) throw Error('请拆分为 150 页以内的文档。')
    const pages = []
    for (let n = 1; n <= doc.numPages; n++) {
      signal?.throwIfAborted()
      const page = await doc.getPage(n)
      const data = await page.getTextContent()
      let row = '',
        y: number | undefined,
        right = -Infinity
      for (const item of data.items) {
        if (!('str' in item)) continue
        const x = item.transform[4]
        const newLine =
          y !== undefined && Math.abs(item.transform[5] - y) > Math.max(4, item.height * 0.6)
        if (newLine) {
          // 上一块已带 hasEOL 换行时不重复补换行，避免视觉折行变成空行切断题干。
          if (!row.endsWith('\n')) row += '\n'
          right = -Infinity
        } else if (y !== undefined && x - right > 2 && row && !/[\s\n]$/.test(row)) {
          // 同一行中两个文本块之间有明显水平间距时补空格，避免选项之间或选项与正文粘连。
          row += ' '
        }
        row += item.str + (item.hasEOL ? '\n' : '')
        y = item.transform[5]
        right = Math.max(right, x + (item.width || 0))
      }
      if (row.trim().length < 5) {
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({
          scale: Math.min(2.667, 2300 / Math.max(base.width, base.height)),
        })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        await page.render({ canvas, viewport }).promise
        row = await recognize(canvas, n, doc.numPages)
      }
      pages.push(row)
      page.cleanup()
    }
    return pages.join('\n')
  } finally {
    await task.destroy()
  }
}
export async function readFile(file: File, progress = (msg: string) => {}, signal?: AbortSignal) {
  if (file.size > 24 * 1024 * 1024) throw Error('请使用 24 MB 以内的文件。')
  let worker: Awaited<ReturnType<typeof import('./ocr').newReader>> | undefined
  let stopped = false
  const stop = () => {
    if (!stopped && worker) {
      stopped = true
      void worker.terminate()
    }
  }
  signal?.addEventListener('abort', stop, { once: true })
  const recognize: Recognize = async (canvas, n, total) => {
    progress('本机 OCR 识别中 · 第 ' + n + ' / ' + total + ' 页')
    signal?.throwIfAborted()
    worker ??= await (await import('./ocr')).newReader()
    signal?.throwIfAborted()
    let rejectAbort: () => void
    const interrupted = new Promise<never>((_, reject) => {
      rejectAbort = () => reject(Error('已取消识别。'))
    })
    signal?.addEventListener('abort', rejectAbort!, { once: true })
    try {
      const result = await Promise.race([worker.recognize(canvas), interrupted])
      if (!result.data.text.trim())
        throw Error('第 ' + n + ' 页未识别出文字，请用清晰、正向的图片重试。')
      return result.data.text
    } finally {
      signal?.removeEventListener('abort', rejectAbort!)
      canvas.width = canvas.height = 0
    }
  }
  try {
    const raw = /\.(png|jpe?g|webp)$/i.test(file.name)
      ? await recognize(await (await import('./ocr')).photo(file), 1, 1)
      : /\.docx$/i.test(file.name)
        ? await readDocx(file)
        : /\.pdf$/i.test(file.name)
          ? await readPdf(file, recognize, signal)
          : await file.text()
    if (!raw.trim()) throw Error('没有识别出文字。请检查文件内容。')
    if (raw.length > 350000) throw Error('文字超过 35 万字，请分批导入。')
    signal?.throwIfAborted()
    return raw
  } finally {
    signal?.removeEventListener('abort', stop)
    stop()
  }
}
