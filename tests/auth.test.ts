import test from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, validateCredentials, verifyPassword } from '../src/auth/crypto.ts'
import {
  authenticateAccount,
  endSession,
  getSessionAccount,
  listAccounts,
  registerAccount,
  removeAccountFromStore,
  startSession,
  updateAccountProfile,
  type KeyValueStore,
} from '../src/auth/accounts.ts'

function memoryStore(): KeyValueStore & { dump(): Record<string, string> } {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    key(i: number) {
      return [...data.keys()][i] ?? null
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null
    },
    setItem(key: string, value: string) {
      data.set(key, String(value))
    },
    removeItem(key: string) {
      data.delete(key)
    },
    dump() {
      return Object.fromEntries(data)
    },
  }
}

test('密码规则与 PBKDF2 加盐哈希校验', async () => {
  assert.throws(() => validateCredentials('a', '123456'), /账号/)
  assert.throws(() => validateCredentials('账号 有空格', '123456'), /空格|字符|账号/)
  assert.throws(() => validateCredentials('正常账号', '123'), /密码/)
  assert.equal(validateCredentials('  用户A  ', '123456'), '用户A')

  const one = await hashPassword('secret-pass')
  const two = await hashPassword('secret-pass')
  assert.notEqual(one.salt, two.salt, '相同密码每次应产生不同盐值')
  assert.notEqual(one.hash, two.hash)
  assert.ok(await verifyPassword('secret-pass', one.hash, one.salt, one.iterations))
  assert.ok(!(await verifyPassword('wrong-pass', one.hash, one.salt, one.iterations)))
})

test('注册、登录、会话过期与防重复账号', async () => {
  const store = memoryStore()
  const created = await registerAccount(store, 'Alice', 'password123')
  assert.equal(created.nickname, 'Alice')
  assert.ok(!JSON.stringify(store.dump()).includes('password123'), '本机不得存明文密码')

  await assert.rejects(() => registerAccount(store, 'aLiCe', 'password456'), /已被注册/)
  await assert.rejects(() => authenticateAccount(store, 'Alice', 'bad-password'), /账号或密码错误/)
  const authed = await authenticateAccount(store, 'alice', 'password123')
  assert.equal(authed.id, created.id)

  const session = startSession(store, created.id)
  assert.equal(getSessionAccount(store)?.username, 'Alice')
  assert.equal(getSessionAccount(store, session.exp + 1), undefined, '过期会话失效')

  await registerAccount(store, 'Bob', 'password456')
  assert.equal(listAccounts(store).length, 2)
  endSession(store)
  assert.equal(getSessionAccount(store), undefined)
})

test('资料编辑校验、注销账号确认与按账号清理本地键', async () => {
  const store = memoryStore()
  const alice = await registerAccount(store, 'Alice', 'password123')
  await registerAccount(store, 'Bob', 'password456')
  startSession(store, alice.id)
  store.setItem('shiti:' + alice.id + ':target', '2027-12-20')
  store.setItem('shiti:other-id:target', '2027-12-21')
  store.setItem('shiti:theme', 'dark')

  assert.throws(() => updateAccountProfile(store, alice.id, { nickname: '   ', avatar: 0 }))
  assert.throws(() => updateAccountProfile(store, alice.id, { nickname: '阿丽', avatar: 9 }))
  assert.throws(() =>
    updateAccountProfile(store, alice.id, {
      nickname: '阿丽',
      avatar: 1,
      avatarImage: 'javascript:alert(1)',
    }),
  )
  const updated = updateAccountProfile(store, alice.id, {
    nickname: '阿丽',
    avatar: 2,
    avatarImage: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  })
  assert.equal(updated.nickname, '阿丽')
  assert.equal(updated.avatar, 2)

  assert.throws(() => removeAccountFromStore(store, alice.id, '错误名字'), /不一致/)
  assert.equal(listAccounts(store).length, 2)

  removeAccountFromStore(store, alice.id, 'Alice')
  assert.equal(listAccounts(store).length, 1)
  assert.equal(getSessionAccount(store), undefined)
  assert.equal(store.getItem('shiti:' + alice.id + ':target'), null)
  assert.equal(store.getItem('shiti:other-id:target'), '2027-12-21', '不误删其他账号的键')
  assert.equal(store.getItem('shiti:theme'), 'dark')
})
