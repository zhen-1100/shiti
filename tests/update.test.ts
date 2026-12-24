import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseUpdate } from '../src/update.ts'
const asset = {
  name: 'shiti-0.6.10-release.apk',
  size: 1048576,
  digest: 'sha256:' + 'a'.repeat(64),
}
const release = { tag_name: 'v0.6.10', assets: [asset] }
test('按数字比较版本，拒绝同版、旧版和预发行版', () => {
  assert.equal(parseUpdate(release, '0.6.9', 'release')?.version, '0.6.10')
  assert.equal(parseUpdate(release, '0.6.10', 'release'), null)
  assert.equal(parseUpdate(release, '0.7.0', 'release'), null)
  assert.throws(() => parseUpdate({ ...release, prerelease: true }, '0.6.3', 'release'))
})
test('匹配渠道并检查文件摘要', () => {
  assert.throws(() => parseUpdate(release, '0.6.3', 'debug'))
  assert.throws(() =>
    parseUpdate({ ...release, assets: [{ ...asset, digest: null }] }, '0.6.3', 'release'),
  )
})
