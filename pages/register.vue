<template>
  <main class="rg">
    <div class="rg__aura" aria-hidden="true"></div>
    <section class="rg__stage">
      <div class="container rg__inner">
        <div class="rg__copy">
          <p class="rg__eyebrow"><span class="rg__dot" aria-hidden="true"></span>加入 ViceTable</p>
          <h1 class="rg__title">先有个<br />自己的位置</h1>
          <p class="rg__lead">
            注册一个账号，帖子、私信、群聊和资产都用同一个身份。网页端和 App 互通，不用重复注册。
          </p>

          <ol class="rg__steps">
            <li>
              <span class="rg__step-no">01</span>
              <div>
                <b>取一个账号名</b>
                <p>数字和英文字母，注册后就是你在站内的唯一名字。</p>
              </div>
            </li>
            <li>
              <span class="rg__step-no">02</span>
              <div>
                <b>设置登录密码</b>
                <p>至少 6 位，同时包含字母和数字；不要和别的网站共用。</p>
              </div>
            </li>
            <li>
              <span class="rg__step-no">03</span>
              <div>
                <b>开始逛</b>
                <p>注册完成后会直接登录，先去圈子和动态里看看。</p>
              </div>
            </li>
          </ol>

          <p class="rg__aside">
            已有账号？<NuxtLink to="/login">直接登录</NuxtLink>
          </p>
        </div>

        <div class="rg__panel">
          <div v-if="auth.logged" class="rg-card rg-card--state">
            <span class="rg-state__mark" aria-hidden="true"><AppIcon name="user" :size="22" /></span>
            <h2>你已经登录</h2>
            <p>
              当前浏览器登录的是
              <b>{{ auth.user?.screenName || auth.user?.name }}</b>。要注册新账号，先退出当前账号。
            </p>
            <div class="rg-state__acts">
              <NuxtLink class="pill pill--fill" to="/">回首页</NuxtLink>
              <button class="pill pill--quiet" type="button" :disabled="busy" @click="switchAccount">
                退出并注册新账号
              </button>
            </div>
          </div>

          <div v-else-if="configError" class="rg-card rg-card--state">
            <span class="rg-state__mark rg-state__mark--error" aria-hidden="true">
              <AppIcon name="info" :size="22" />
            </span>
            <h2>注册设置没有读到</h2>
            <p>{{ configError }}</p>
            <div class="rg-state__acts">
              <button class="pill pill--fill" type="button" :disabled="configLoading" @click="loadConfig">
                {{ configLoading ? '重试中' : '再试一次' }}
              </button>
              <NuxtLink class="pill pill--quiet" to="/login">先登录</NuxtLink>
            </div>
          </div>

          <div v-else-if="configLoading || !config" class="rg-card rg-card--loading" aria-live="polite">
            <span class="rg-loading__line rg-loading__line--short"></span>
            <span class="rg-loading__line rg-loading__line--title"></span>
            <span class="rg-loading__line"></span>
            <span class="rg-loading__line"></span>
            <span class="rg-loading__line rg-loading__line--button"></span>
            <p>正在读取注册设置…</p>
          </div>

          <div v-else-if="closed" class="rg-card rg-card--state">
            <span class="rg-state__mark" aria-hidden="true"><AppIcon name="lock" :size="22" /></span>
            <h2>邮箱注册暂未开放</h2>
            <p>
              当前站点只开放手机号注册，网页端还没有接入手机号验证。可以先去 App 注册，再回来登录。
            </p>
            <div class="rg-state__acts">
              <NuxtLink class="pill pill--fill" to="/login">去登录</NuxtLink>
            </div>
          </div>

          <form v-else class="rg-card" novalidate @submit.prevent="submit">
            <header class="rg-card__head">
              <p class="rg-card__kicker">创建账号</p>
              <h2>把你的位置占下来</h2>
              <p>带 <span aria-hidden="true">*</span> 的是必填项。</p>
            </header>

            <div class="rg-fields">
              <label class="rg-field">
                <span>账号 <i aria-hidden="true">*</i></span>
                <input
                  v-model="form.name"
                  name="name"
                  autocomplete="username"
                  inputmode="text"
                  maxlength="32"
                  required
                  placeholder="数字或英文字母"
                />
                <small>只允许数字和英文字母，注册后不可随意更改。</small>
              </label>

              <label class="rg-field">
                <span>邮箱 <i aria-hidden="true">*</i></span>
                <input
                  v-model="form.mail"
                  name="mail"
                  type="email"
                  autocomplete="email"
                  inputmode="email"
                  required
                  placeholder="you@example.com"
                />
                <small>{{ needsEmailCode ? '验证码会发送到这个邮箱。' : '用于找回账号和接收重要通知。' }}</small>
              </label>

              <div v-if="needsEmailCode" class="rg-field">
                <span>邮箱验证码 <i aria-hidden="true">*</i></span>
                <div class="rg-code">
                  <input
                    v-model="form.code"
                    name="code"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxlength="8"
                    placeholder="填写邮件里的验证码"
                    aria-label="邮箱验证码"
                  />
                  <button
                    class="rg-code__btn"
                    type="button"
                    :disabled="codeBusy || countdown > 0"
                    @click="sendCode"
                  >
                    {{ codeLabel }}
                  </button>
                </div>
                <small v-if="captchaRequired" class="rg-field__warn">
                  接口要求图形验证码，但注册配置没有返回验证级别。请把这条提示交给管理员核对，不要绕过校验。
                </small>
              </div>

              <label class="rg-field">
                <span>密码 <i aria-hidden="true">*</i></span>
                <input
                  v-model="form.password"
                  name="password"
                  type="password"
                  autocomplete="new-password"
                  required
                  placeholder="至少 6 位，字母 + 数字"
                />
              </label>

              <label class="rg-field">
                <span>确认密码 <i aria-hidden="true">*</i></span>
                <input
                  v-model="form.repassword"
                  name="repassword"
                  type="password"
                  autocomplete="new-password"
                  required
                  placeholder="再填一次密码"
                />
              </label>

              <label v-if="needsInvite" class="rg-field">
                <span>注册码 <i aria-hidden="true">*</i></span>
                <input
                  v-model="form.inviteCode"
                  name="inviteCode"
                  autocomplete="off"
                  required
                  placeholder="填写圈主提供的注册码"
                />
                <small>当前站点开启了注册码，没有注册码无法完成注册。</small>
              </label>
            </div>

            <label class="rg-check">
              <input v-model="agree" name="agree" type="checkbox" />
              <span>
                我已阅读并同意
                <NuxtLink to="/settings/agreement" target="_blank">用户协议</NuxtLink>
                和
                <NuxtLink to="/settings/privacy-policy" target="_blank">隐私政策</NuxtLink>
              </span>
            </label>

            <p v-if="error" class="rg-error" role="alert">{{ error }}</p>

            <button class="pill pill--fill rg-submit" type="submit" :disabled="busy" :aria-busy="busy">
              <AppIcon name="user" :size="16" />{{ busy ? '正在创建' : '注册并登录' }}
            </button>

            <p class="rg-card__foot">
              已经有账号？<NuxtLink to="/login">直接登录</NuxtLink>
            </p>
          </form>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 网页端注册页。
 *
 * 对齐 App `pages/user/register.vue`：
 *  - 账号只允许数字/英文字母；
 *  - 密码至少 6 位，且同时包含字母和数字；
 *  - 邮箱验证码、注册码按上游 regConfig 开关显示；
 *  - 注册成功后 BFF 自动用同一对账号密码登录并落 vt_sess。
 *
 * 上游 `systemStarPro/app` 是已知坏接口（API_ISSUES #8），这里不读它；
 * 使用真实公开的 `SProUsers/regConfig`。注册配置读不到时不猜默认值。
 */
import { loginTarget } from '~/utils/loginTarget'

interface RegisterConfig {
  isEmail: 0 | 1
  isInvite: 0 | 1
  isPhone: 0 | 1
}

interface SimpleResult {
  code: number
  msg?: string
  captchaRequired?: boolean
  loginFailed?: boolean
}

const auth = useAuth()
const route = useRoute()

const config = ref<RegisterConfig | null>(null)
const configLoading = ref(true)
const configError = ref('')
const form = reactive({
  name: '',
  mail: '',
  password: '',
  repassword: '',
  code: '',
  inviteCode: ''
})
const agree = ref(false)
const error = ref('')
const busy = ref(false)
const codeBusy = ref(false)
const countdown = ref(0)
const captchaRequired = ref(false)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const needsEmailCode = computed(() => config.value?.isEmail === 1)
const needsInvite = computed(() => config.value?.isInvite === 1)
/** 后端在 isPhone=1、isEmail=0 时会明确拒绝邮箱注册。 */
const closed = computed(() => config.value?.isEmail === 0 && config.value?.isPhone === 1)

const codeLabel = computed(() => {
  if (codeBusy.value) return '发送中'
  if (countdown.value > 0) return `${countdown.value} 秒后重发`
  return '获取验证码'
})

function messageOf(err: unknown, fallback: string): string {
  const e = err as { data?: { msg?: string }; message?: string }
  return e?.data?.msg || e?.message || fallback
}

function clearCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

function startCountdown() {
  clearCountdown()
  countdown.value = 60
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) clearCountdown()
  }, 1000)
}

async function loadConfig() {
  configLoading.value = true
  configError.value = ''
  try {
    const res = await $fetch<{ code: number; msg?: string; data?: RegisterConfig }>(
      '/api/auth/register/config'
    )
    if (res.code !== 1 || !res.data) {
      configError.value = res.msg || '注册配置读取失败'
      return
    }
    config.value = res.data
  } catch (err) {
    configError.value = messageOf(err, '注册配置读取失败，请稍后再试')
  } finally {
    configLoading.value = false
  }
}

const NAME_RE = /^[A-Za-z0-9]+$/
const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d`~!@#$%^&*()_+<>?:"{},.\/\\;'[\]]{6,}$/

function validationError(): string {
  if (!form.name.trim()) return '请先填写账号'
  if (!NAME_RE.test(form.name.trim())) return '账号只能使用数字和英文字母'
  if (!form.mail.trim()) return '请填写邮箱'
  if (!MAIL_RE.test(form.mail.trim())) return '请填写有效的邮箱地址'
  if (needsEmailCode.value && !form.code.trim()) return '请填写邮箱验证码'
  if (!form.password) return '请设置密码'
  if (!PASSWORD_RE.test(form.password)) return '密码至少包含字母和数字，且长度必须大于 5 位'
  if (form.password !== form.repassword) return '两次输入的密码不一致'
  if (needsInvite.value && !form.inviteCode.trim()) return '请填写注册码'
  if (!agree.value) return '请先阅读并同意用户协议和隐私政策'
  return ''
}

async function sendCode() {
  if (codeBusy.value || countdown.value > 0) return
  error.value = ''
  captchaRequired.value = false
  if (!MAIL_RE.test(form.mail.trim())) {
    error.value = '请先填写有效的邮箱'
    return
  }

  codeBusy.value = true
  try {
    const res = await $fetch<SimpleResult>('/api/auth/register/send-code', {
      method: 'POST',
      body: { mail: form.mail.trim() }
    })
    if (res.code !== 1) {
      error.value = res.msg || '验证码发送失败'
      captchaRequired.value = Boolean(res.captchaRequired)
      return
    }
    startCountdown()
  } catch (err) {
    error.value = messageOf(err, '验证码发送失败，请稍后再试')
  } finally {
    codeBusy.value = false
  }
}

function nextTarget(): string {
  const origin = import.meta.client ? location.origin : ''
  const referrer = import.meta.client ? document.referrer : ''
  const target = loginTarget(route.query.from, origin, referrer)
  // 刷新注册页时 referrer 可能就是 /register；注册成功后不能回到自己。
  return target === '/register' ||
    target.startsWith('/register/') ||
    target.startsWith('/register?') ||
    target.startsWith('/register#')
    ? '/'
    : target
}

async function submit() {
  if (busy.value) return
  error.value = validationError()
  if (error.value) return

  busy.value = true
  try {
    const res = await $fetch<SimpleResult & { user?: unknown }>('/api/auth/register', {
      method: 'POST',
      body: {
        name: form.name.trim(),
        mail: form.mail.trim(),
        password: form.password,
        code: form.code.trim(),
        inviteCode: form.inviteCode.trim()
      }
    })

    if (res.code !== 1) {
      error.value = res.msg || '注册没有通过'
      return
    }
    if (res.loginFailed) {
      await navigateTo('/login?registered=1')
      return
    }

    await auth.load(true)
    await navigateTo(nextTarget())
  } catch (err) {
    error.value = messageOf(err, '注册请求失败，请稍后再试')
  } finally {
    busy.value = false
  }
}

async function switchAccount() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.signOut('/register')
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  void loadConfig()
  void auth.load()
})
onBeforeUnmount(clearCountdown)

useHead({ title: '注册 · ViceTable' })
</script>
