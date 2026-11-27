<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">←</NuxtLink>
      <h1 class="mlist__title">账号安全</h1>
    </header>

    <p v-if="note" class="mlist__note">{{ note }}</p>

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
              {{ d.deviceName || d.deviceType || '未知设备' }}
              <span v-if="Number(d.isCurrent) === 1" class="dev__tag">当前设备</span>
            </p>
            <p class="mlist__intro">
              {{ d.loginType || '密码登录' }} · {{ d.ipLocation || '未知位置' }} ·
              {{ Number(d.isOnline) === 1 ? '在线' : '离线' }}
            </p>
            <p class="mlist__intro">登录于 {{ stamp(d.createTime) }}</p>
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
  </main>
</template>

<script setup lang="ts">
import { useSecurity } from '~/composables/useSecurity'

definePageMeta({ middleware: 'auth' })

const { devices, loading, loaded, note, busy, loadDevices, revoke, revokeAll, changePassword } = useSecurity()

const oldPassword = ref('')
const password = ref('')
const repeat = ref('')

await loadDevices()
useHead({ title: '账号安全 · ViceTable' })

const onChange = () => changePassword(oldPassword.value, password.value, repeat.value)

/** 上游 createTime 是毫秒时间戳，页面里的 shanghaiMinute 吃秒 */
const stamp = (ts?: number) => (ts ? shanghaiMinute(ts > 1e12 ? Math.floor(ts / 1000) : ts) : '—')
</script>