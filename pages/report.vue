<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" :to="backTo"><AppIcon name="back" :size="15" /></NuxtLink>
      <h1 class="mlist__title">{{ isFeedback ? '意见反馈' : '举报 / 帮助' }}</h1>
    </header>

    <p class="mlist__state">
      {{ isFeedback
        ? '如您在使用过程中遇到问题，有意见建议要与我们反馈，或者截图举报违规内容，请通过下方管理员列表直接与我们取得联系。注意：举报请提供违规内容截图和举报对象的账号 id。'
        : '举报走私聊管理员，说明情况后会有人跟进。请写清被举报的内容、时间与对方账号 id，有截图一并带上；选一位管理员打开会话，原因会自动填进输入框。' }}
    </p>

    <form class="idf" @submit.prevent>
      <label class="idf__row">
        <span class="idf__k">{{ isFeedback ? '反馈内容' : '举报原因' }}</span>
        <textarea v-model="reason" class="idf__input" rows="4" maxlength="1000" :placeholder="isFeedback ? '写清楚遇到的问题、建议或要反馈的内容（选填）' : '写清楚被举报的内容、时间和原因（选填）'" />
      </label>
    </form>

    <p v-if="loading && !loaded" class="mlist__state">正在取管理员…</p>
    <p v-else-if="!rows.length" class="mlist__state">{{ note || '暂时没有可联系的管理员' }}</p>

    <ul v-else class="mlist__rows">
      <li v-for="u in rows" :key="u.uid" class="mlist__user">
        <img v-if="u.avatar" class="mlist__avatar" :src="u.avatar" alt="" />
        <div class="mlist__body">
          <p class="mlist__name">{{ u.screenName || u.name || '管理员' }}</p>
          <p class="mlist__intro">{{ introOf(u) }}</p>
        </div>
        <button class="mlist__actbtn" type="button" :disabled="opener.busy.value" @click="start(u)">{{ isFeedback ? '反馈' : '去举报' }}</button>
      </li>
    </ul>

    <p v-if="rows.length && note" class="mlist__note" role="status">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
import { clipText } from '~/utils/text'

definePageMeta({ middleware: 'auth' })

interface AdminRow {
  uid: number
  name?: string
  screenName?: string
  avatar?: string
  introduce?: string
}

const route = useRoute()
const bff = useBff()
const isFeedback = computed(() => String(route.query.type || '') === 'fk')
const opener = useOpenChat()

/** 从谁那里点进来就回谁那；直接打开则回首页（`//host` 这类协议相对地址不放行） */
const backTo = computed(() => {
  const from = String(route.query.from || '')
  return from.startsWith('/') && !from.startsWith('//') ? from : '/'
})

const rows = ref<AdminRow[]>([])
const loading = ref(false)
const loaded = ref(false)
const loadNote = ref('')
/** 帖子 / 评论菜单点进来时带预填原因（App utils/commentReport.js 的标题格式） */
const reason = ref(String(route.query.reason || '').slice(0, 1000))
const note = computed(() => loadNote.value || opener.note.value)

async function load() {
  loading.value = true
  loadNote.value = ''
  try {
    const res = await bff.get<{ code: number; msg?: string; data?: AdminRow[] }>('/SProUsers/userList', {
      searchParams: JSON.stringify({ groupKey: 'administrator' }),
      limit: 10,
      page: 1,
      order: 'created'
    })
    if (res?.code !== 1) {
      loadNote.value = res?.msg || '管理员列表没取回来，稍后再试'
      return
    }
    rows.value = Array.isArray(res.data) ? res.data : []
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function introOf(admin: AdminRow): string {
  return clipText(admin.introduce || '', 100) || '点右侧按钮打开会话，举报内容会自动填进输入框。'
}

function start(admin: AdminRow) {
  const name = String(admin.screenName || admin.name || '管理员')
  return opener.open(admin.uid, name, reason.value)
}

await load()
useHead({ title: '举报 / 帮助 · ViceTable' })
</script>