import { hashPassword, randomToken, validateCredentials, verifyPassword } from './crypto.ts'

export interface Account {
  id: string
  username: string
  nickname: string
  avatar: number
  avatarImage?: string
  salt: string
  hash: string
  iterations: number
  createdAt: number
}

export interface Session {
  accountId: string
  token: string
  exp: number
}

// 与 DOM Storage 同构，便于在 Node 测试中注入内存存储。
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const USERS_KEY = 'shiti:auth:users'
export const SESSION_KEY = 'shiti:auth:session'
export const SESSION_DAYS = 30
export const AVATAR_PRESETS = 6

function readJson<T>(store: KeyValueStore, key: string, fallback: T): T {
  try {
    const raw = store.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function listAccounts(store: KeyValueStore): Account[] {
  const rows = readJson<unknown>(store, USERS_KEY, [])
  if (!Array.isArray(rows)) return []
  return rows.filter(
    (row): row is Account =>
      !!row &&
      typeof row === 'object' &&
      typeof (row as Account).id === 'string' &&
      typeof (row as Account).username === 'string' &&
      typeof (row as Account).nickname === 'string' &&
      typeof (row as Account).hash === 'string' &&
      typeof (row as Account).salt === 'string',
  )
}

function saveAccounts(store: KeyValueStore, accounts: Account[]) {
  store.setItem(USERS_KEY, JSON.stringify(accounts))
}

export function getSessionAccount(store: KeyValueStore, now = Date.now()) {
  const session = readJson<Session | null>(store, SESSION_KEY, null)
  if (!session || typeof session.accountId !== 'string' || session.exp <= now) return undefined
  return listAccounts(store).find((a) => a.id === session.accountId)
}

export async function registerAccount(
  store: KeyValueStore,
  username: string,
  password: string,
): Promise<Account> {
  const name = validateCredentials(username, password)
  const accounts = listAccounts(store)
  if (accounts.some((a) => a.username.toLowerCase() === name.toLowerCase()))
    throw Error('该账号已被注册，请直接登录或更换账号名。')
  const passwordHash = await hashPassword(password)
  const account: Account = {
    id: crypto.randomUUID(),
    username: name,
    nickname: name,
    avatar: 0,
    ...passwordHash,
    createdAt: Date.now(),
  }
  accounts.push(account)
  saveAccounts(store, accounts)
  return account
}

export async function authenticateAccount(
  store: KeyValueStore,
  username: string,
  password: string,
): Promise<Account> {
  const name = username.trim().toLowerCase()
  const account = listAccounts(store).find((a) => a.username.toLowerCase() === name)
  if (!account || !(await verifyPassword(password, account.hash, account.salt, account.iterations)))
    throw Error('账号或密码错误。')
  return account
}

export function startSession(store: KeyValueStore, accountId: string) {
  const session: Session = {
    accountId,
    token: randomToken(),
    exp: Date.now() + SESSION_DAYS * 86_400_000,
  }
  store.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

export function endSession(store: KeyValueStore) {
  store.removeItem(SESSION_KEY)
}

export function isAvatarDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 200_000 &&
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  )
}

export function updateAccountProfile(
  store: KeyValueStore,
  accountId: string,
  patch: { nickname: string; avatar: number; avatarImage?: string },
) {
  const nickname = patch.nickname.trim()
  if (!nickname || nickname.length > 32) throw Error('昵称长度需为 1–32 个字符。')
  if (!Number.isInteger(patch.avatar) || patch.avatar < 0 || patch.avatar >= AVATAR_PRESETS)
    throw Error('头像编号无效。')
  if (patch.avatarImage !== undefined && !isAvatarDataUrl(patch.avatarImage))
    throw Error('头像图片格式无效，请重新选择图片。')
  const accounts = listAccounts(store)
  const account = accounts.find((a) => a.id === accountId)
  if (!account) throw Error('当前账号不存在，请重新登录。')
  account.nickname = nickname
  account.avatar = patch.avatar
  if (patch.avatarImage) account.avatarImage = patch.avatarImage
  else delete account.avatarImage
  saveAccounts(store, accounts)
  return { ...account }
}

export function removeAccountFromStore(
  store: KeyValueStore,
  accountId: string,
  confirmUsername: string,
) {
  const accounts = listAccounts(store)
  const account = accounts.find((a) => a.id === accountId)
  if (!account) throw Error('当前账号不存在。')
  if (confirmUsername.trim() !== account.username) throw Error('输入的账号名不一致。')
  saveAccounts(
    store,
    accounts.filter((a) => a.id !== accountId),
  )
  endSession(store)
  const prefix = 'shiti:' + accountId + ':'
  const keys: string[] = []
  if ('length' in store && typeof (store as Storage).key === 'function') {
    for (let i = 0; i < (store as Storage).length; i++) {
      const key = (store as Storage).key(i)
      if (key?.startsWith(prefix)) keys.push(key)
    }
  }
  for (const key of keys) store.removeItem(key)
  return account
}
