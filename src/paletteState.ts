import { ref } from 'vue'
import { loadPaletteId } from './palettes'

/** 当前主题色板 id，由 App.vue 监听并应用到根节点与本地存储。 */
export const activePalette = ref<string>(loadPaletteId())
