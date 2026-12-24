import { Capacitor, registerPlugin } from '@capacitor/core'

export const androidVault = Capacitor.getPlatform() === 'android'
const plugin = registerPlugin<{
  read(input: { id: string }): Promise<{ value?: string }>
  save(input: { id: string; value: string }): Promise<void>
  clear(input: { id: string }): Promise<void>
}>('ApiVault')

export async function saveApi(id: string, value: string) {
  if (androidVault) await plugin.save({ id, value })
}
export async function readApi(id: string) {
  if (androidVault) return (await plugin.read({ id })).value
}
export async function clearApi(id: string) {
  if (androidVault) await plugin.clear({ id })
}
