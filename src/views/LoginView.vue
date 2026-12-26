<script setup lang="ts">
import { computed, ref } from 'vue'
import { BookOpenCheck, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-vue-next'
import { web } from '../web'
import { signIn, signUp } from '../auth/session'

const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const error = ref('')
const pending = ref(false)
const isLogin = computed(() => mode.value === 'login')

function switchMode(next: 'login' | 'register') {
  if (pending.value) return
  mode.value = next
  password.value = ''
  confirmPassword.value = ''
  error.value = ''
}
async function submit() {
  if (pending.value) return
  error.value = ''
  if (!isLogin.value && password.value !== confirmPassword.value) {
    error.value = '两次输入的密码不一致。'
    return
  }
  pending.value = true
  try {
    if (isLogin.value) await signIn(username.value, password.value)
    else await signUp(username.value, password.value)
  } catch (e) {
    error.value = (e as Error).message || '操作失败，请重试。'
    pending.value = false
  }
}
</script>

<template>
  <main class="login-screen">
    <section class="login-hero">
      <span class="login-logo"><BookOpenCheck /></span>
      <h1>拾题</h1>
      <p>306 西医综合 · {{ web ? '本地网页版' : '离线刷题与模考' }}</p>
    </section>

    <form class="panel login-card" autocomplete="off" @submit.prevent="submit">
      <h2>{{ isLogin ? '账号登录' : '注册本机账号' }}</h2>
      <p class="login-note">
        {{
          isLogin
            ? '登录后进入你的专属题库与学习记录。'
            : '每个账号独立保存记录，本机离线即可使用。'
        }}
      </p>

      <label class="login-field">
        <span>账号</span>
        <div class="login-input">
          <UserRound />
          <input
            v-model="username"
            aria-label="账号"
            autocomplete="username"
            placeholder="2–32 个字符"
            maxlength="32"
            required
          />
        </div>
      </label>
      <label class="login-field">
        <span>密码</span>
        <div class="login-input">
          <LockKeyhole />
          <input
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            aria-label="密码"
            autocomplete="new-password"
            placeholder="至少 6 位"
            maxlength="128"
            required
          />
          <button
            type="button"
            class="eye-btn"
            :aria-label="showPassword ? '隐藏密码' : '显示密码'"
            @click="showPassword = !showPassword"
          >
            <EyeOff v-if="showPassword" /><Eye v-else />
          </button>
        </div>
      </label>
      <label v-if="!isLogin" class="login-field">
        <span>确认密码</span>
        <div class="login-input">
          <LockKeyhole />
          <input
            v-model="confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            aria-label="确认密码"
            placeholder="再输入一次密码"
            maxlength="128"
            required
          />
        </div>
      </label>

      <p v-if="error" class="login-error" role="alert">{{ error }}</p>
      <button class="primary login-submit" :disabled="pending">
        {{ pending ? '请稍候…' : isLogin ? '登录' : '注册并进入拾题' }}
      </button>
      <button
        type="button"
        class="switch-mode"
        :disabled="pending"
        @click="switchMode(isLogin ? 'register' : 'login')"
      >
        {{ isLogin ? '还没账号？去注册' : '已有账号？去登录' }}
      </button>
    </form>

    <p v-if="web" class="login-foot">账号和学习记录保存在这台电脑的数据库里。首次使用请注册，已有学习备份可在「我的 → 设置」中恢复。</p>
    <p v-else class="login-foot">
      账号与练习数据只保存在这台设备上，不联网同步。请牢记密码，注销账号后数据无法恢复。
    </p>
  </main>
</template>

<style scoped>
.login-screen {
  max-width: 480px;
  margin: 0 auto;
  min-height: 100dvh;
  padding: calc(40px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 20px
    calc(32px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  display: grid;
  align-content: center;
  gap: 20px;
}
.login-hero {
  text-align: center;
}
.login-logo {
  width: 64px;
  height: 64px;
  margin: 0 auto 10px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  background: var(--btn);
  color: #fff;
  box-shadow: 0 10px 24px #145e5030;
}
.login-logo svg {
  width: 34px;
  height: 34px;
}
.login-hero h1 {
  font-size: 30px;
  letter-spacing: 0.12em;
}
.login-hero p {
  color: var(--muted);
  font-size: 14px;
  margin-top: 4px;
}
.login-card {
  display: grid;
  gap: 14px;
  padding: 24px 22px 18px;
}
.login-card h2 {
  font-size: 20px;
}
.login-note {
  font-size: 13px;
  color: var(--muted);
  margin-top: -8px;
}
.login-field {
  display: grid;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}
.login-input {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 13px;
  background: var(--surface);
}
.login-input:focus-within {
  border-color: var(--green);
  box-shadow: 0 0 0 2px var(--light);
}
.login-input > svg {
  width: 18px;
  color: var(--muted);
  flex-shrink: 0;
}
.login-input input {
  flex: 1;
  min-width: 0;
  border: 0;
  margin: 0;
  padding: 12px 0;
  background: transparent;
}
.login-input input:focus {
  outline: none;
}
.eye-btn {
  min-width: 36px;
  min-height: 36px;
}
.eye-btn svg {
  width: 18px;
}
.login-error {
  color: #b34235;
  font-size: 14px;
}
.login-submit {
  width: 100%;
}
.switch-mode {
  color: var(--green);
  font-size: 14px;
  min-height: 40px;
}
.login-foot {
  text-align: center;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.7;
}
</style>
