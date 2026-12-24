import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import './paper.css'
import './palettes.css'

import { restoreApi } from './model'
void restoreApi().finally(() => createApp(App).mount('#app'))
