<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 发帖</p>
        <h1>起一帖</h1>
        <p class="page-head__lead">标题写清这一帖在讲什么，正文随便写，选一个圈子发出去。</p>
      </div>
    </section>

    <section class="section">
      <div class="container compose">
        <div v-if="!logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再写。
        </div>

        <form v-else class="compose__card" @submit.prevent="submit">
          <div class="compose__row">
            <label class="compose__label" for="c-section">圈子</label>
            <select id="c-section" v-model.number="section" class="compose__field">
              <option :value="0" disabled>选一个圈子</option>
              <option v-for="s in sections" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>

          <div class="compose__row">
            <label class="compose__label" for="c-title">标题</label>
            <input
              id="c-title"
              v-model="title"
              class="compose__field"
              maxlength="80"
              placeholder="一句话说清这帖在讲什么"
            />
          </div>

          <div class="compose__row">
            <label class="compose__label" for="c-text">正文</label>
            <textarea
              id="c-text"
              v-model="text"
              class="compose__field compose__text"
              placeholder="写点具体的：情报、经验、问题都行。"
            />
          </div>

          <div class="compose__foot">
            <span v-if="msg" class="compose__msg">{{ msg }}</span>
            <button
              type="submit"
              class="pill pill--fill"
              :disabled="busy || !section || !title.trim() || !text.trim()"
            >
              {{ busy ? '发' : '发出去' }}
            </button>
          </div>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { StarList, StarSection } from '~/types/starpro'

const api = useBff()
// vt_token 是 httpOnly，useCookie 读不到；登录态统一从 useAuth() 取
const auth = useAuth()
const logged = computed(() => auth.logged)

const { data: sections } = await useAsyncData('compose-sections', async () => {
  // 与 App 圈子选择页 pages/forum/section.vue:188-193 同款：limit 50 / page 1
  const res = await api.get<StarList<StarSection>>('/SProForum/sectionList', { limit: 50, page: 1 })
  return res?.code === 1 ? res.data : []
})

const route = useRoute()
const preset = Number(route.query.section || 0)
const section = ref(Number.isFinite(preset) ? preset : 0)
const title = ref('')
const text = ref('')
const busy = ref(false)
const msg = ref('')

useHead({ title: '起一帖 · ViceTable' })

async function submit() {
  if (busy.value) return
  busy.value = true
  msg.value = ''
  try {
    const body = new URLSearchParams({
      title: title.value.trim(),
      text: text.value.replace(/\r?\n/g, '||rn||').trim(),
      isMd: '0',
      isDraft: '0',
      section: String(section.value)
    })
    const raw = await $fetch<string>('/SProForum/post', { method: 'POST', body, responseType: 'text' })
    const res = JSON.parse(raw) as { code: number; msg?: string }
    if (res.code === 1) {
      await navigateTo('/')
      return
    }
    msg.value = res.msg || '没发出去，再试一次。'
  } catch {
    msg.value = '网络断了，再试一次。'
  } finally {
    busy.value = false
  }
}
</script>