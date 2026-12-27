import type { Account } from './auth/accounts'
import type { Bank } from './bank'
import type { Chapter } from './topics'

export const web = import.meta.env.MODE === 'web'
export const pages = import.meta.env.MODE === 'pages'
export type WebUser = Omit<Account, 'salt' | 'hash' | 'iterations'> & {
  elapsed: number
  target: string
}
export let user: WebUser | undefined
export let catalog: { annual: Bank[]; mapping: Chapter[] }

export async function request<T>(path: string, data?: unknown): Promise<T> {
  const body = JSON.stringify(data)
  const response = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shiti-User': user?.id ?? '',
    },
    body,
    keepalive: !!body && body.length < 12000,
  })
  if (response.status === 401 && user) location.reload()
  const value = await response.json()
  if (!response.ok)
    throw Error(typeof value.detail === 'string' ? value.detail : '请检查输入内容。')
  return value
}

// 顺序写入，防止快速翻页时较早的草稿覆盖交卷结果。
let pending = Promise.resolve()
export function save<T = void>(path: string, data: unknown) {
  const result = pending.then(() => request<T>(path, data))
  pending = result.then(
    () => {},
    () => {},
  )
  return result
}

export async function connect() {
  user = (await request<WebUser | null>('session')) ?? undefined
  catalog = user ? await request('bank') : { annual: [], mapping: [] }
}
