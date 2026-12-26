import { createApp } from 'vue'
import { connect, web } from './web'
import './style.css'
import './paper.css'
import './palettes.css'

async function start() {
  if (web) await connect()
  const [{ default: App }, { restoreApi }] = await Promise.all([
    import('./App.vue'),
    import('./model'),
  ])
  await restoreApi()
  createApp(App).mount('#app')
}

start().catch((error) => {
  console.error(error)
  document.querySelector('#app')!.textContent = web
    ? '无法加载拾题，请确认本地服务已启动后刷新。'
    : '拾题加载失败，请重新打开。'
})
