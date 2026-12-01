<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '消息', to: '/messages/inbox' }, { label: '聊天信息', to: `/chat/${chatid}/info` }, { label: '编辑群聊' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">编辑群聊</h1>
    </header>

    <p v-if="note" class="mlist__note">{{ note }}</p>

    <section class="idf">
      <p class="idf__desc">群名和头像对所有成员可见，改完立刻生效。</p>
      <form class="idf__form" @submit.prevent="save">
        <div class="idf__row">
          <span class="idf__k">群头像</span>
          <button class="cedit__face" type="button" :disabled="busy" aria-label="更换群头像" @click="pickFile">
            <ChatFace :avatar="pic" :initial="initialUpper(name, '群')" :name="name || '群聊'" />
            <span class="cedit__badge" aria-hidden="true">换</span>
          </button>
          <input ref="fileInput" class="pe-face__file" type="file" accept="image/*" @change="onFile" />
        </div>
        <label class="idf__row">
          <span class="idf__k">群聊名称</span>
          <input
            v-model="name"
            class="idf__input"
            type="text"
            maxlength="30"
            placeholder="输入群聊名称"
            autocomplete="off"
          />
        </label>
        <button class="idf__submit" type="submit" :disabled="busy">
          {{ busy ? '正在保存…' : '保存' }}
        </button>
      </form>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 编辑群聊资料。对齐 App `pages/manage/addGroup.vue?postType=edit`：
 * 头像先传 `upload`（scene=chat）拿 url，再 `SProChat/editGroup{id,name,pic}`；
 * 群名与头像都必填，缺一项就提示「请完成表单填写」。
 * 入口只有群管理员的「修改群资料」，直接开链接也按同一条件拦。
 */
import { initialUpper } from '~/utils/text'

definePageMeta({ middleware: 'auth', key: route => route.path })

const route = useRoute()
const auth = useAuth()
const bff = useBff()
const uploader = useImageUpload()

const chatid = Number(route.params.id)
if (!Number.isFinite(chatid) || chatid <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个会话不存在' })
}

const { data: room } = await useChatRoom(chatid)
if (!room.value || Number(room.value.type || 0) !== 1) {
  throw createError({ statusCode: 404, statusMessage: '这不是群聊' })
}

const groupKey = String(auth.user?.groupKey || '')
if (groupKey !== 'administrator' && groupKey !== 'editor') {
  throw createError({ statusCode: 403, statusMessage: '只有群管理员能改群资料' })
}

const name = ref(String(room.value.name || ''))
const pic = ref(String(room.value.pic || ''))
const note = ref('')
const busy = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

function pickFile() {
  if (!busy.value) fileInput.value?.click()
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  busy.value = true
  note.value = ''
  try {
    const { url, error } = await uploader.upload(file, 'chat')
    if (error) {
      note.value = error
      return
    }
    pic.value = url
  } finally {
    busy.value = false
  }
}

async function save() {
  if (busy.value) return
  if (!name.value.trim() || !pic.value) {
    note.value = '请完成表单填写'
    return
  }
  busy.value = true
  note.value = ''
  try {
    const res = await bff.get<{ code?: number; msg?: string }>('/SProChat/editGroup', {
      id: chatid,
      name: name.value.trim(),
      pic: pic.value
    })
    if (Number(res?.code) === 1) {
      // 信息页与聊天页都吃 `chat-room-{id}` 这份缓存，改完先刷新再回去，否则还显示旧群名/旧头像
      await refreshNuxtData(`chat-room-${chatid}`)
      await navigateTo(`/chat/${chatid}/info`)
      return
    }
    note.value = res?.msg || '没保存成功'
  } finally {
    busy.value = false
  }
}

useHead({ title: '编辑群聊 · ViceTable' })
</script>