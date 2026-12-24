export const latest = 'https://api.github.com/repos/zhen-1100/shiti-releases/releases/latest'
export function parseUpdate(data: any, current: string, channel: string) {
  if (!/^v\d+\.\d+\.\d+$/.test(data?.tag_name) || data.draft || data.prerelease)
    throw Error('版本信息无效')
  const version = data.tag_name.slice(1) as string
  const parts = current.split('.').map(Number)
  const diff = version
    .split('.')
    .map((n, i) => Number(n) - parts[i])
    .find((n) => n !== 0)
  if (!diff || diff < 0) return null
  const asset = data.assets?.find(
    (a: { name: string }) => a.name === 'shiti-' + version + '-' + channel + '.apk',
  )
  if (!/^sha256:[a-f0-9]{64}$/.test(asset?.digest)) throw Error('未找到匹配的安装包')
  return {
    version,
    digest: asset.digest.slice(7) as string,
    notes: String(data.body || '').slice(0, 400),
    size: (asset.size / 1048576).toFixed(1),
  }
}
