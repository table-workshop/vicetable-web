<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" :to="backTo">←</NuxtLink>
      <h1 class="mlist__title">举报 / 帮助</h1>
    </header>

    <p class="mlist__state">
      举报走私聊管理员，说明情况后会有人跟进。先选一位管理员，再写清楚发生了什么。
    </p>

    <p v-if="loading && !loaded" class="mlist__state">正在取管理员…</p>
    <p v-else-if="note" class="mlist__note">{{ note }}</p>

    <ul v-else class="mlist__rows">
      <li v-for="u in rows" :key="u.uid" class="mlist__user">
        <img v-if="u.avatar" class="mlist__avatar" :src="u.avatar" alt="" />
        <div class="mlist__body">
          <p class="mlist__name">{{ u.screenName || u.name || '管理员' }}</p>
          <p class="mlist__intro">点右侧按钮打开会话，举报内容会自动填进输入框。</p>
        </div>
        <button class="mlist__actbtn" type="button" :disabled="busy" @click="start(u)">去举报</button>
      </li>
    </ul>

    <form class="idf" @submit.prevent>
      <label class="idf__row">
        <span class="idf__k">举报原因</span>
        <textarea v-model="reason" class="idf__input" rows="4" maxlength="200" placeholder="写清楚被举报的内容、时间和原因" />
      </label>
    </form>
  </main>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

interface AdminRow {
  uid: number
  name?: string
  screenName?: string
  avatar?: string
}

const route = useRoute()
const bff = useBff()

/** 从谁那里点进来就回谁那；直接打开则回首页（`//host` 这类协议相对地址不放行） */
const backTo = computed(() => {
  const from = String(route.query.from || '')
  return from.startsWith('/') && !from.startsWith('//') ? from : '/'
})

const rows = ref<AdminRow[]>([])
const loading = ref(false)
const loaded = ref(false)
const note = ref('')
const reason = ref('')
const busy = ref(false)

async function load() {
  loading.value = true
  note.value = ''
  try {
    const res = await bff.get<{ code: number; msg?: string; data?: AdminRow[] }>('/SProUsers/userList', {
      searchParams: JSON.stringify({ groupKey: 'administrator' }),
      limit: 10,
      page: 1,
      order: 'created'
    })
    if (res?.code !== 1) {
      note.value = res?.msg || '管理员列表没取回来，稍后再试'
      return
    }
    rows.value = Array.isArray(res.data) ? res.data : []
    loaded.value = true
  } finally {
    loading.value = false
  }
}

async function start(admin: AdminRow) {
  if (busy.value) return
  busy.value = true
  try {
    const res = await bff.get<{ code: number; msg?: string; data?: number }>('/SProChat/getPrivateChat', {
      uid: admin.uid
    })
    if (res?.code !== 1 || !res.data) {
      note.value = res?.msg || '会话没建起来，稍后再试'
      return
    }
    const name = String(admin.screenName || admin.name || '管理员')
    await navigateTo({
      path: `/chat/${res.data}`,
      query: { uid: admin.uid, name, text: reason.value || '' }
    })
  } finally {
    busy.value = false
  }
}

await load()
useHead({ title: '举报 / 帮助 · ViceTable' })
</script>