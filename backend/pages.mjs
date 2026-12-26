import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { once } from 'node:events'

const task = getDocument({
  url: pathToFileURL(resolve(process.argv[2])).href,
  cMapUrl: resolve('node_modules/pdfjs-dist/cmaps') + '/',
  cMapPacked: true,
  verbosity: 0,
})
const document = await task.promise
for (let n = 1; n <= document.numPages; n++) {
  const page = await document.getPage(n)
  const { items } = await page.getTextContent()
  const text = items.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('')
  if (!process.stdout.write(JSON.stringify([n, text]) + '\n')) await once(process.stdout, 'drain')
  page.cleanup()
}
await task.destroy()
