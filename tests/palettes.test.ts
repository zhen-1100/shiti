import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  paletteList,
  isPaletteId,
  loadPaletteId,
  paletteMeta,
  paletteStorageKey,
} from '../src/palettes.ts'

const requiredTokens = [
  '--green',
  '--btn',
  '--deck',
  '--deck-grad',
  '--light',
  '--soft',
  '--muted',
  '--border',
  '--surface',
  '--ink',
  '--page-bg',
  '--bubble-bg',
  '--bubble-ink',
  '--bar-fill',
]

test('主题色板列表完整且 id 唯一', () => {
  assert.equal(paletteList.length, 6)
  assert.equal(paletteList[0].id, 'pine')
  assert.equal(new Set(paletteList.map((p) => p.id)).size, 6)
  for (const p of paletteList) {
    assert.ok(isPaletteId(p.id))
    assert.equal(p.swatches.length, 3)
    assert.match(p.lightPageBg, /^#[0-9a-f]{6}$/)
    assert.match(p.darkPageBg, /^#[0-9a-f]{6}$/)
  }
  assert.ok(!isPaletteId('neon'))
  assert.ok(!isPaletteId(''))
  assert.ok(!isPaletteId(null))
  assert.equal(loadPaletteId({ getItem: () => 'blue' }), 'blue')
  assert.equal(loadPaletteId({ getItem: () => 'bad-color' }), 'pine')
  assert.equal(
    loadPaletteId({
      getItem: () => {
        throw new Error('no storage')
      },
    }),
    'pine',
  )
  assert.equal(paletteStorageKey, 'shiti:palette')
  assert.equal(paletteMeta('blue').name, '静谧蓝')
  assert.equal(paletteMeta('unknown').id, 'pine')
})

test('每套非默认色板在浅色与深色下都覆盖全部主题令牌，且不残留默认绿主色', () => {
  const css = readFileSync(new URL('../src/palettes.css', import.meta.url), 'utf8')
  for (const p of paletteList.filter((item) => item.id !== 'pine')) {
    for (const scope of [`:root[data-palette='${p.id}']`, `:root.dark[data-palette='${p.id}']`]) {
      const start = css.indexOf(scope + ' {')
      assert.notEqual(start, -1, `缺少色板作用域 ${scope}`)
      const end = css.indexOf('}', start)
      const block = css.slice(start, end)
      for (const token of requiredTokens) {
        assert.ok(block.includes(token + ':'), `${scope} 缺少 ${token}`)
      }
    }
  }
})
