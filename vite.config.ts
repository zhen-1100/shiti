import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    vue(),
    {
      // 题库与考点索引以 .json.gz 随源码保存，构建时解压为普通模块；浏览器端不需要解压库。
      name: 'gzip-json',
      enforce: 'pre',
      load(id) {
        const file = id.split('?')[0]
        if (!file.endsWith('.json.gz')) return
        return 'export default ' + gunzipSync(readFileSync(file)).toString('utf8')
      },
    },
    {
      name: 'offline-ocr',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const language = req.url?.match(/^\/ocr\/(chi_sim|eng)\.traineddata$/)?.[1]
          if (!language) return next()
          res.setHeader('Content-Type', 'application/octet-stream')
          res.end(languageData(language))
        })
      },
      generateBundle() {
        for (const code of ['chi_sim', 'eng'])
          this.emitFile({
            type: 'asset',
            fileName: 'ocr/' + code + '.traineddata',
            source: languageData(code),
          })
      },
    },
  ],
  server: {
    port: 5196,
    watch: { ignored: ['**/*.apk', '**/android/**', '**/.local/**'] },
  },
})
function languageData(code: string) {
  return gunzipSync(
    readFileSync(
      'node_modules/@tesseract.js-data/' + code + '/4.0.0_best_int/' + code + '.traineddata.gz',
    ),
  )
}
