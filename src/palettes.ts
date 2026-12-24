export interface PaletteOption {
  id: string
  name: string
  desc: string
  /** 色卡预览用的三个代表色：[主色, 辅助色, 浅底色] */
  swatches: [string, string, string]
  /** 浅色/深色模式下浏览器与系统状态栏的背景色 */
  lightPageBg: string
  darkPageBg: string
}

export const paletteList: PaletteOption[] = [
  {
    id: 'pine',
    name: '青杉绿',
    desc: '默认清爽护眼绿',
    swatches: ['#145e50', '#8bdaba', '#e8f4ef'],
    lightPageBg: '#f3f7f5',
    darkPageBg: '#10201c',
  },
  {
    id: 'blue',
    name: '静谧蓝',
    desc: '沉稳专注海洋蓝',
    swatches: ['#1b5e9e', '#82bff5', '#e8f2fc'],
    lightPageBg: '#f3f7fb',
    darkPageBg: '#0d1824',
  },
  {
    id: 'violet',
    name: '葡萄紫',
    desc: '柔和优雅薰衣草',
    swatches: ['#6741a8', '#c4a6f7', '#f0eafa'],
    lightPageBg: '#f7f5fb',
    darkPageBg: '#161022',
  },
  {
    id: 'amber',
    name: '暖阳橙',
    desc: '温暖赤陶暖橘色',
    swatches: ['#9c4a1f', '#f0b183', '#fbece4'],
    lightPageBg: '#fbf7f4',
    darkPageBg: '#1e1511',
  },
  {
    id: 'rose',
    name: '蔷薇粉',
    desc: '温柔明快浆果粉',
    swatches: ['#b03569', '#f394bf', '#fce9f1'],
    lightPageBg: '#fbf5f8',
    darkPageBg: '#1e1118',
  },
  {
    id: 'slate',
    name: '墨岩青',
    desc: '极简克制青石灰',
    swatches: ['#2f4a5c', '#94b8cc', '#e7eff3'],
    lightPageBg: '#f4f7f8',
    darkPageBg: '#10181d',
  },
]

const ids = new Set(paletteList.map((p) => p.id))

export function isPaletteId(value: unknown): value is string {
  return typeof value === 'string' && ids.has(value)
}

export const paletteStorageKey = 'shiti:palette'

export function loadPaletteId(storage?: Pick<Storage, 'getItem'>): string {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(paletteStorageKey) ?? ''
    return isPaletteId(raw) ? raw : 'pine'
  } catch {
    return 'pine'
  }
}

export function paletteMeta(id: string): PaletteOption {
  return paletteList.find((p) => p.id === id) ?? paletteList[0]
}
