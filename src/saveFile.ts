import { registerPlugin, Capacitor } from '@capacitor/core'
const files = registerPlugin<{ save(input: { name: string; text: string }): Promise<void> }>(
  'LocalFiles',
)
export async function saveFile(name: string, text: string) {
  name = name.replace(/[\\/:*?"<>|]/g, '_')
  if (Capacitor.isNativePlatform()) return files.save({ name, text })
  const a = document.createElement('a')
  a.download = name
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
