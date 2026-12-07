<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '设置' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">设置</h1>
    </header>

    <ul class="st-list">
      <li v-for="row in rows" :key="row.to">
        <NuxtLink class="st-row st-row--ico" :to="row.to">
          <span class="st-row__ico"><AppIcon :name="row.icon" :size="18" /></span>
          <span class="st-row__text">
            <span class="st-row__label">{{ row.label }}</span>
            <span class="st-row__desc">{{ row.desc }}</span>
          </span>
          <AppIcon class="st-row__go" name="chevron" :size="16" />
        </NuxtLink>
      </li>
      <li class="st-row st-row--ico st-row--cache">
        <span class="st-row__ico"><AppIcon name="trash" :size="18" /></span>
        <span class="st-row__text">
          <span class="st-row__label">清除缓存</span>
          <span class="st-row__desc">清理搜索历史、消息已读位置等本地数据，不会退出登录。</span>
        </span>
        <button class="st-clear" type="button" :disabled="cacheBusy" @click="clearCache">
          {{ cacheBusy ? '清理中' : cacheLabel || '清理' }}
        </button>
      </li>
      <li class="st-row st-row--ico st-row--quit">
        <span class="st-row__ico"><AppIcon name="logout" :size="18" /></span>
        <span class="st-row__text">
          <span class="st-row__label">退出登录</span>
          <span class="st-row__desc">退出后要重新登录才能发帖和私信。</span>
        </span>
        <button class="st-quit" type="button" :disabled="busy" @click="signOut">
          {{ busy ? '退出中' : '退出' }}
        </button>
      </li>
    </ul>
  </main>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { name } = useSiteIdentity()
const busy = ref(false)
const cacheBusy = ref(false)
const cacheLabel = ref('')

/**
 * 设置总入口。App `pages/user/setup.vue` 有 14 行，网页端只保留有真页面的：
 * 账号安全 / 隐私 / 通知 / 输入 / 意见反馈 / 关于 / 清除缓存。
 * 收货地址是上游死代码（API_ISSUES 第 25 条），提现与切换账号是 App 渠道和多账号体系，
 * 外观固定深色；「联系我们」三个接口 404（第 26 条）。意见反馈与 App
 * `pages/user/help.vue` 同一条链路：列管理员 → 带原因开私聊，网页端就是 `/report`。
 */
const rows = [
  { to: '/settings/security', label: '账号安全', desc: '改密码、看登录设备、下线其它设备。', icon: 'lock' },
  { to: '/settings/privacy', label: '隐私设置', desc: '关注列表和粉丝列表给不给别人看。', icon: 'eye' },
  { to: '/settings/notify', label: '消息通知', desc: '点赞、评论、@ 这些提醒收不收。', icon: 'bell' },
  { to: '/settings/input', label: '输入设置', desc: '回车发送、表情连续输入。', icon: 'edit' },
  { to: '/report?from=/settings&type=fk', label: '意见反馈', desc: '找管理员反馈问题或提建议。', icon: 'message' },
  { to: '/settings/about', label: '关于我们', desc: '站点名称、备案与版权。', icon: 'compass' }
]

function readCacheBytes() {
  if (!import.meta.client) return 0
  let bytes = 0
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (!key) continue
    const value = localStorage.getItem(key) || ''
    bytes += key.length + value.length
  }
  return bytes
}

function refreshCacheLabel() {
  const kb = readCacheBytes() / 1024
  cacheLabel.value = kb < 100 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`
}

function clearCache() {
  if (!import.meta.client || cacheBusy.value) return
  if (!window.confirm('是否清除缓存？')) return
  cacheBusy.value = true
  try {
    const keep = localStorage.getItem('vt-input-prefs')
    localStorage.clear()
    if (keep) localStorage.setItem('vt-input-prefs', keep)
    refreshCacheLabel()
  } finally {
    cacheBusy.value = false
  }
}

onMounted(refreshCacheLabel)

async function signOut() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.signOut()
  } finally {
    busy.value = false
  }
}

useHead(() => ({ title: '设置 · ' + name.value }))
</script>