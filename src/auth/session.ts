import { pages, web, user, save } from '../web'
import { ref } from 'vue'
import { clearApi } from './vault'
import { deleteDB } from 'idb'
import {
  authenticateAccount,
  endSession,
  getSessionAccount,
  listAccounts,
  registerAccount,
  removeAccountFromStore,
  startSession,
  updateAccountProfile,
  type Account,
} from './accounts'

const GUEST_CLAIM_KEY = 'shiti:guest-claimed'
function initialProfile(): Omit<Account, 'salt' | 'hash' | 'iterations'> | undefined {
  // Pages 只使用当前浏览器的独立学习库，刷新后仍能打开同一份记录。
  if (pages) return { id: 'pages', username: 'pages', nickname: '拾题访客', avatar: 0, createdAt: 0 }
  if (web) return user
  if (typeof localStorage !== 'undefined') return getSessionAccount(localStorage)
}
export const currentUser = ref(initialProfile())
export const scope = currentUser.value ? 'shiti:' + currentUser.value.id + ':' : 'shiti:'
export const accountDbName = (id: string) => 'shiti-' + id

async function reloadAfterAuth() {
  location.reload()
}

export async function signIn(username: string, password: string) {
  if (web) {
    await save('auth/login', { username, password })
    return reloadAfterAuth()
  }
  const account = await authenticateAccount(localStorage, username, password)
  startSession(localStorage, account.id)
  await reloadAfterAuth()
}

// 第一个注册的账号继承旧版“本机用户（游客）”数据；之后注册的账号从零开始。
export async function signUp(username: string, password: string) {
  if (web) {
    await save('auth/register', { username, password })
    return reloadAfterAuth()
  }
  const firstAccount = listAccounts(localStorage).length === 0
  const account = await registerAccount(localStorage, username, password)
  startSession(localStorage, account.id)
  if (firstAccount && localStorage.getItem(GUEST_CLAIM_KEY) !== '1') {
    const { migrateGuestToAccount } = await import('../storage')
    await migrateGuestToAccount(accountDbName(account.id))
    for (const key of ['shiti:target', 'shiti:elapsed']) {
      const value = localStorage.getItem(key)
      if (value !== null)
        localStorage.setItem('shiti:' + account.id + ':' + key.slice('shiti:'.length), value)
    }
    localStorage.setItem(GUEST_CLAIM_KEY, '1')
  }
  await reloadAfterAuth()
}

export async function signOut() {
  if (web) await save('logout', {})
  else endSession(localStorage)
  await reloadAfterAuth()
}

export async function saveUserProfile(nickname: string, avatar: number, avatarImage?: string) {
  if (!currentUser.value) throw Error('请先登录。')
  if (web) {
    await save('profile', { nickname, avatar, avatarImage })
    Object.assign(currentUser.value, { nickname, avatar, avatarImage })
    return
  }
  const next = updateAccountProfile(localStorage, currentUser.value.id, {
    nickname,
    avatar,
    avatarImage,
  })
  currentUser.value = next
}

export async function deleteCurrentAccount(confirmUsername: string) {
  const account = currentUser.value
  if (!account) throw Error('请先登录。')
  if (confirmUsername.trim() !== account.username) throw Error('输入的账号名不一致。')
  if (web) {
    await save('delete-account', { username: account.username })
    return reloadAfterAuth()
  }
  await clearApi(account.id)
  removeAccountFromStore(localStorage, account.id, confirmUsername)
  const { closeDatabase } = await import('../storage')
  await closeDatabase()
  await deleteDB(accountDbName(account.id))
  await reloadAfterAuth()
}
