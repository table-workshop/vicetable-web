<template>
  <main class="lg">
    <section class="lg__stage">
      <div class="container lg__inner">
        <div class="lg__copy">
          <h1 class="lg__title">进来坐</h1>
          <p class="lg__lead">
            网页端和 App 用同一个账号，发帖、回帖、签到、上传都认这一个身份。
          </p>
          <ul class="lg__facts">
            <li><b>不用重新注册</b>在 App 里注册过的号，这里直接登。</li>
            <li><b>登录态存在服务器</b>浏览器里看不到你的 token，换设备也不会串号。</li>
          </ul>
        </div>

        <div class="lg__panel">
          <!-- 已登录：直接给出口，不再重复画表单 -->
          <div v-if="auth.logged" class="lg-card">
            <div class="lg-card__who">
              <span class="lg-card__face" aria-hidden="true">
                <img v-if="auth.user?.avatar" :src="auth.user.avatar" alt="" fetchpriority="high" />
                <span v-else>{{ initial }}</span>
                <UserVerifyBadge v-if="Number(auth.user?.lvrz || 0) === 1" :verified-name="auth.user?.lvrzName" />
              </span>
              <div>
                <p class="lg-card__nameline">
                  <span class="lg-card__name">{{ auth.user?.screenName || auth.user?.name }}</span>
                  <UserBadges :level="levelOf(auth.user?.experience ?? 0)" :vip="auth.user?.isvip" />
                </p>
                <p class="lg-card__meta">{{ roleText }}</p>
              </div>
            </div>
            <div class="lg-card__acts">
              <NuxtLink class="pill pill--fill" :to="`/user/${auth.user?.uid ?? 0}`">我的账号</NuxtLink>
              <button class="pill pill--quiet nowrap" type="button" :disabled="busy" @click="signOut">
                {{ quitLabel }}
              </button>
            </div>
            <button class="lg-card__link" type="button" :disabled="busy" @click="signOutForget">
              退出并让这台设备忘掉我
            </button>
          </div>

          <!-- 记住登录：一键登回来（App 的 showSavedLogin 快捷页同款） -->
          <div v-else-if="rememberCard && !formOpen" class="lg-card">
            <p class="lg-card__hint">上次在这台设备登录过</p>
            <div class="lg-card__who">
              <span class="lg-card__face" aria-hidden="true">
                <img v-if="rememberCard.avatar" :src="rememberCard.avatar" alt="" fetchpriority="high" />
                <span v-else>{{ rememberInitial }}</span>
              </span>
              <div>
                <p class="lg-card__name">{{ rememberCard.name }}</p>
                <p class="lg-card__meta">记住登录 30 天内有效</p>
              </div>
            </div>
            <div class="lg-card__acts">
              <button class="pill pill--fill nowrap" type="button" :disabled="busy" @click="quickLogin">
                {{ quickLabel }}
              </button>
              <button class="pill pill--quiet" type="button" :disabled="busy" @click="openForm">
                换个账号
              </button>
            </div>
            <p v-if="error" class="lg-error" role="alert">{{ error }}</p>
          </div>

          <!-- 密码登录 -->
          <form v-else class="lg-card" novalidate @submit.prevent="submit">
            <label class="lg-field">
              <span>账号</span>
              <input
                v-model="name"
                name="name"
                autocomplete="username"
                inputmode="text"
                required
                placeholder="手机号 / 邮箱 / 用户名"
              />
            </label>

            <label class="lg-field">
              <span>密码</span>
              <input
                v-model="password"
                name="password"
                type="password"
                autocomplete="current-password"
                required
                placeholder="用户密码"
              />
            </label>

            <label class="lg-check">
              <input v-model="remember" type="checkbox" name="remember" />
              <span>记住这台设备，30 天内免密登录</span>
            </label>

            <p v-if="error" class="lg-error" role="alert">{{ error }}</p>

            <button class="pill pill--fill lg-submit" type="submit" :disabled="busy" :aria-busy="busy">
              <AppIcon name="lock" :size="16" />{{ submitLabel }}
            </button>

            <p class="lg-note">
              还没有账号？<NuxtLink to="/register">注册一个</NuxtLink>，也可以先在 App 注册再回来登录。
            </p>
            <button v-if="rememberCard" class="lg-card__link" type="button" @click="formOpen = false">
              回到上次登录的账号
            </button>
          </form>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 登录页。
 *
 * 与 App `pages/user/login.vue` 的对应关系：
 *  - 密码登录 → `onPwdMainBtn()` → `login()`（form 里是 `params=JSON.stringify({name,password,deviceId,deviceName,deviceType})`）；
 *  - 「记住这台设备」→ `promptRememberThen()` 勾选后补 `remember: 1`，后端回 `rememberToken`；
 *  - 快捷页 → `showSavedLogin` / `loginWithSavedExec()`（autoLogin）；
 *  - 退出 → `SProUsers/signOut`（App `utils/api.js:668` 同一个接口），本地快照一并清掉。
 *
 * 手机验证码登录与三方登录（QQ/微信/微博）故意不做：
 * App 的开关来自 `systemStarPro/app`，而那个接口在当前部署下永远回
 * {"msg":"应用不存在或密钥错误","code":0}（`utils/api.js` 里 `appKey` 是空串），
 * 所以 App 自己也显示不出这两个登录方式。没有开关就不该凭空造按钮。
 */
import { loginTarget } from '~/utils/loginTarget'
import { firstGlyph } from '~/utils/text'

const auth = useAuth()
const route = useRoute()

const name = ref('')
const password = ref('')
const remember = ref(true)
const busy = ref(false)
const error = ref('')
const formOpen = ref(false)

const rememberCard = computed(() => auth.state.remember)

const initial = computed(() => firstGlyph(auth.user?.screenName || auth.user?.name, '我'))
const rememberInitial = computed(() => firstGlyph(rememberCard.value?.name, '我'))

const submitLabel = computed(() => (busy.value ? '登录中' : '登录'))
const quitLabel = computed(() => (busy.value ? '退出中' : '退出登录'))
const quickLabel = computed(() => (busy.value ? '登录中' : '登录此账号'))
const roleText = computed(() => {
  const g = (auth.user?.groupKey || '').toLowerCase()
  const roleMap: Record<string, string> = {
    administrator: '站点管理员',
    editor: '站点编辑',
    contributor: '作者',
    subscriber: '成员'
  }
  const role = roleMap[g] || '社区成员'
  return role
})

/** 登录成功后回哪儿：`?from=` 优先，其次 referrer（规则在 utils/loginTarget.ts） */
function nextTarget() {
  const origin = import.meta.client ? location.origin : ''
  const referrer = import.meta.client ? document.referrer : ''
  return loginTarget(route.query.from, origin, referrer)
}

/** 从「上次登录」卡片切到表单时，把上一次快捷登录的失败提示清掉 */
function openForm() {
  error.value = ''
  formOpen.value = true
}

async function submit() {
  if (busy.value) return
  error.value = ''
  const n = name.value.trim()
  if (!n || !password.value) {
    error.value = '账号和密码都要填'
    return
  }
  busy.value = true
  try {
    const res = await auth.login({ name: n, password: password.value, remember: remember.value })
    if (res.code === 1) {
      await navigateTo(nextTarget())
      return
    }
    error.value = res.msg || '登录没有通过'
  } catch {
    error.value = '网络或反代出问题，稍后再试'
  } finally {
    busy.value = false
  }
}

async function quickLogin() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    const res = await auth.remember()
    if (res.code === 1) {
      await navigateTo(nextTarget())
      return
    }
    error.value = res.msg || '记住登录已失效，请输入密码'
    formOpen.value = true
  } catch {
    error.value = '网络或反代出问题，稍后再试'
  } finally {
    busy.value = false
  }
}

async function signOut() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.signOut()
  } finally {
    busy.value = false
  }
}

async function signOutForget() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.forget()
    formOpen.value = true
  } finally {
    busy.value = false
  }
}

// 已经是登录状态就别再显示「上次登录」卡片
watch(
  () => auth.logged,
  (v) => {
    if (v) formOpen.value = false
  }
)

useHead({ title: '登录 · ViceTable' })
</script>
