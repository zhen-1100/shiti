// 本机账号密码使用 PBKDF2-SHA256 加盐哈希，不在本机保存明文密码。
export const PBKDF2_ITERATIONS = 150_000
const enc = new TextEncoder()

export function bytesToBase64(bytes: Uint8Array) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

export function base64ToBytes(value: string) {
  const binary = atob(value)
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

export function randomToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    material,
    256,
  )
  return new Uint8Array(bits)
}

export async function hashPassword(password: string) {
  const salt = new Uint8Array(16)
  crypto.getRandomValues(salt)
  const hash = await derive(password, salt, PBKDF2_ITERATIONS)
  return {
    salt: bytesToBase64(salt),
    hash: bytesToBase64(hash),
    iterations: PBKDF2_ITERATIONS,
  }
}

export async function verifyPassword(
  password: string,
  expectedBase64: string,
  saltBase64: string,
  iterations: number,
) {
  let expected: Uint8Array
  let salt: Uint8Array
  try {
    expected = base64ToBytes(expectedBase64)
    salt = base64ToBytes(saltBase64)
  } catch {
    return false
  }
  if (!Number.isInteger(iterations) || iterations < 1 || expected.length !== 32) return false
  const actual = await derive(password, salt, iterations)
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= actual[i] ^ expected[i]
  return diff === 0
}

export function validateCredentials(username: string, password: string) {
  const name = username.trim()
  if (name.length < 2 || name.length > 32) throw Error('账号长度需为 2–32 个字符。')
  if (/\s/.test(name)) throw Error('账号中不能包含空格。')
  if (password.length < 6 || password.length > 128) throw Error('密码长度需为 6–128 位。')
  return name
}
