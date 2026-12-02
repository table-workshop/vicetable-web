<template>
  <main class="mlist">
    <PageCrumb :items="crumbs" />
    <header class="mlist__head">
      <h1 class="mlist__title">账号安全</h1>
    </header>

    <p v-if="note" class="mlist__note">{{ note }}</p>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">账号</h2>
      </div>
      <ul class="st-list">
        <li class="st-row">
          <span class="st-row__text"><span class="st-row__label">用户名</span></span>
          <span class="st-row__value">{{ auth.user?.name || '—' }}</span>
        </li>
        <li class="st-row">
          <span class="st-row__text"><span class="st-row__label">账号状态</span></span>
          <span class="st-row__value">{{ accountStatus }}</span>
        </li>
        <li class="st-row">
          <span class="st-row__text"><span class="st-row__label">手机号</span></span>
          <span class="st-row__value">{{ account.phone || '未绑定' }}</span>
        </li>
        <li class="st-row">
          <span class="st-row__text"><span class="st-row__label">邮箱</span></span>
          <span class="st-row__value">{{ account.mail || '未绑定' }}</span>
        </li>
      </ul>
    </section>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">修改密码</h2>
      </div>
      <p class="idf__desc">改完要用新密码重新登录。</p>
      <form class="idf__form" @submit.prevent="onChange">
        <label class="idf__row">
          <span class="idf__k">原密码</span>
          <input v-model="oldPassword" class="idf__input" type="password" autocomplete="current-password" />
        </label>
        <label class="idf__row">
          <span class="idf__k">新密码</span>
          <input v-model="password" class="idf__input" type="password" autocomplete="new-password" />
        </label>
        <label class="idf__row">
          <span class="idf__k">再输一次</span>
          <input v-model="repeat" class="idf__input" type="password" autocomplete="new-password" />
        </label>
        <button class="idf__submit" type="submit" :disabled="busy">保存新密码</button>
      </form>
    </section>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">多设备登录</h2>
      </div>
      <ul class="st-list">
        <li class="st-row">
          <span class="st-row__text">
            <span class="st-row__label">允许多设备同时登录</span>
            <span class="st-row__desc">{{ multiDesc }}</span>
          </span>
          <button
            class="st-sw"
            :class="{ 'is-on': multi.isMultiDevice === 1 }"
            type="button"
            role="switch"
            aria-label="允许多设备同时登录"
            :aria-checked="multi.isMultiDevice === 1"
            :disabled="multi.systemMultiDevice === 0 || busy"
            @click="setMulti(multi.isMultiDevice === 1 ? 0 : 1)"
          >
            <span class="st-sw__knob" />
          </button>
        </li>
      </ul>
    </section>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">登录设备</h2>
        <button v-if="devices.length" class="mlist__actbtn" type="button" :disabled="busy" @click="revokeAll">
          下线其它设备
        </button>
      </div>

      <p v-if="loading && !loaded" class="idf__desc">正在取设备…</p>
      <p v-else-if="loaded && !devices.length" class="idf__desc">还没有其它设备登录记录。</p>

      <ul v-else class="mlist__rows dev">
        <li v-for="d in devices" :key="d.sessionId" class="dev__row">
          <div class="mlist__body">
            <p class="mlist__name">
              {{ d.deviceName || '未知设备' }}
              <span v-if="Number(d.isCurrent) === 1" class="dev__tag">当前设备</span>
            </p>
            <p class="mlist__intro">
              {{ loginTypeText(d.loginType) }} / {{ d.ipLocation || '未知归属地' }} /
              {{ Number(d.isOnline) === 1 ? '在线' : '离线' }}
            </p>
            <p class="mlist__intro">登录于 {{ stampMinute(d.loginAt) || '—' }}</p>
          </div>
          <button
            v-if="Number(d.isCurrent) !== 1"
            class="mlist__actbtn"
            type="button"
            :disabled="busy"
            @click="revoke(d.sessionId)"
          >下线</button>
        </li>
      </ul>
    </section>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">注销账号</h2>
      </div>
      <p class="idf__desc">
        注销后用户信息会从平台删除，已发布的帖子、评论等保留并以「用户已注销」显示。注销需管理员审核，预计 5 个工作日内完成。
      </p>
      <button class="st-quit" type="button" :disabled="busy" @click="onDeleteAccount">注销账号</button>
    </section>
  </main>
</template>

<script setup lang="ts">
import { useAccountSecurity } from '~/composables/useAccountSecurity'
import { useDevices } from '~/composables/useDevices'
import { loginTypeText } from '~/utils/device'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const route = useRoute()
const crumbs = computed(() => {
  if (route.query.from !== 'user') {
    return [{ label: '首页', to: '/' }, { label: '设置', to: '/settings' }, { label: '账号安全' }]
  }
  const name = userDisplayNameOr(auth.user)
  return [
    { label: '首页', to: '/' },
    { label: '用户', to: auth.user?.uid ? `/user/${auth.user.uid}` : '/me' },
    { label: name },
    { label: '账号安全' }
  ]
})
const deviceApi = useDevices()
const accountApi = useAccountSecurity()
const { devices, loading, loaded, multi, loadDevices, loadMulti, setMulti, revoke, revokeAll } = deviceApi
const { account, loadAccount, changePassword, deleteAccount } = accountApi
const note = computed(() => deviceApi.note.value || accountApi.note.value)
const busy = computed(() => deviceApi.busy.value || accountApi.busy.value)

const oldPassword = ref('')
const password = ref('')
const repeat = ref('')

/** App `useredit.vue:setSafe` 的账号状态四态 */
const accountStatus = computed(() => {
  if (!account.value.loaded || account.value.systemBan === -1) return '获取中…'
  if (account.value.systemBan === 1) return '有限制'
  if (account.value.systemBan === 2) return '注销中'
  return '正常'
})

/** App `deviceList.vue` 的三档说明文案 */
const multiDesc = computed(() => {
  if (!multi.value.loaded) return '正在读取…'
  if (multi.value.systemMultiDevice === 0) return '管理员已关闭多设备'
  if (multi.value.isMultiDevice === 1) return '关闭后自动移除全部其他设备'
  return '开启后支持多设备登录'
})

await Promise.all([loadDevices(), loadMulti(), loadAccount()])
useHead({ title: '账号安全 · ViceTable' })

const onChange = () => changePassword(oldPassword.value, password.value, repeat.value)

/** 与 App 两次弹窗同义：先说明注销后果，再确认一次 */
async function onDeleteAccount() {
  if (!window.confirm('注销后用户信息会从平台删除，帖子、评论等保留并以「用户已注销」显示；注销需管理员审核，预计 5 个工作日内完成。')) return
  if (!window.confirm('确定要注销当前账号吗？')) return
  const res = await deleteAccount()
  if (res?.code === 1) {
    window.alert(res.msg || '注销申请已提交')
    await navigateTo('/')
  }
}

</script>