<script setup lang="ts">
import type { StarList, StarPost, StarSectionDetail, StarSigninConfig, StarModerator } from '~/types/starpro'
import { plainText } from '~/composables/useContentBlocks'
import { buildClaimSign } from '~/utils/claimSign'

const route = useRoute()
const id = Number(route.params.id)
const bff = useBff()
// 登录态走 useAuth()：vt_token 是 httpOnly，useCookie 在浏览器里读不到，
// 之前「已加入圈子却显示成未登录、点关注被踢去登录页」就是这个原因。
const auth = useAuth()
const token = computed(() => (auth.logged ? 'session' : ''))
const uid = computed(() => (auth.user?.uid ? String(auth.user.uid) : ''))

const ORDERS = [
  { key: 'recommend', label: '精华' },
  { key: 'created', label: '最新' },
  { key: 'replyTime', label: '回复' },
  { key: 'views', label: '最热' },
  { key: 'likes', label: '获赞' }
] as const

const tab = ref(1)
const order = computed(() => ORDERS[tab.value].key)

// 与 App pages/forum/home.vue:1141-1148 同款：精华 tab 传 isrecommend:1，
// 同时 order 回落成 created（后端的 order=recommend 拿不到数据）。
function searchFor(key: string) {
  if (key === 'recommend') return { section: id, status: '1', isTop: '0', isrecommend: 1 }
  return { section: id, status: '1', isTop: '0', order: key }
}
function orderFor(key: string) {
  return key === 'recommend' ? 'created' : key
}

const { data, error, refresh } = await useAsyncData('section-' + id, async () => {
  const [info, posts, signin] = await Promise.all([
    bff.get<{ code: number; data?: StarSectionDetail }>('/api/SProForum/sectionInfo', { id }),
    bff.get<StarList<StarPost>>('/api/SProForum/postList', {
      searchParams: JSON.stringify(searchFor('created')),
      limit: 10,
      page: 1,
      order: 'created'
    }),
    bff.get<{ code: number; data?: StarSigninConfig }>('/api/task/sectionSignin/config', { sectionId: id })
  ])
  return {
    info: info?.data ?? null,
    posts: posts?.code === 1 ? posts.data : [],
    total: posts?.total ?? 0,
    signin: signin?.data ?? null
  }
})

const info = ref<StarSectionDetail | null>(data.value?.info ?? null)
const posts = ref<StarPost[]>(data.value?.posts ?? [])
const total = ref<number>(data.value?.total ?? 0)
const signin = ref<StarSigninConfig | null>(data.value?.signin ?? null)
const page = ref(1)
const busy = ref(false)
const note = ref('')
const done = computed(() => posts.value.length >= total.value)

const topList = ref<StarPost[]>([])
const { data: tops } = await useAsyncData('section-top-' + id, async () => {
  const [g, s] = await Promise.all([
    bff.get<StarList<StarPost>>('/api/SProForum/postList', {
      searchParams: JSON.stringify({ status: '1', isTop: '2' }),
      limit: 5,
      page: 1
    }),
    bff.get<StarList<StarPost>>('/api/SProForum/postList', {
      searchParams: JSON.stringify({ section: id, status: '1', isTop: '1' }),
      limit: 5,
      page: 1
    })
  ])
  const mark = (list?: StarPost[], flag?: string) => (list || []).map((p) => ({ ...p, isTop: Number(flag) }))
  return [...mark(g?.code === 1 ? g.data : [], '2'), ...mark(s?.code === 1 ? s.data : [], '1')]
})
topList.value = tops.value ?? []

if (!info.value && error.value) {
  throw createError({ statusCode: 502, statusMessage: '圈子取不到' })
}

const joined = computed(() => Number(info.value?.isFollow || 0) === 1)
const signed = computed(() => signin.value?.signedToday === true)
const signinOpen = computed(() => {
  const s = signin.value
  if (!s) return false
  return !(s.enabled === false || s.enabled === 0)
})
const moderators = computed<StarModerator[]>(() => info.value?.moderators ?? [])
const signinDays = computed(() => Number(info.value?.clockNum ?? 0))
const backSrc = computed(() => info.value?.bg || info.value?.pic || '')

async function switchTab(i: number) {
  if (i === tab.value || busy.value) return
  tab.value = i
  busy.value = true
  note.value = ''
  try {
    const res = await bff.get<StarList<StarPost>>('/api/SProForum/postList', {
      searchParams: JSON.stringify(searchFor(ORDERS[i].key)),
      limit: 10,
      page: 1,
      order: orderFor(ORDERS[i].key)
    })
    posts.value = res?.code === 1 ? res.data : []
    total.value = res?.total ?? posts.value.length
    page.value = 1
  } finally {
    busy.value = false
  }
}

async function loadMore() {
  if (busy.value || done.value) return
  busy.value = true
  try {
    const next = page.value + 1
    const res = await bff.get<StarList<StarPost>>('/api/SProForum/postList', {
      searchParams: JSON.stringify(searchFor(order.value)),
      limit: 10,
      page: next,
      order: orderFor(order.value)
    })
    if (res?.code === 1 && res.data.length) {
      posts.value = posts.value.concat(res.data)
      page.value = next
      total.value = res.total ?? total.value
    } else {
      total.value = posts.value.length
    }
  } finally {
    busy.value = false
  }
}

async function toggleFollow() {
  if (!token.value) {
    await navigateTo('/login')
    return
  }
  if (busy.value) return
  busy.value = true
  try {
    const type = joined.value ? 0 : 1
    const res = await bff.get<{ code: number; msg?: string }>('/api/SProForum/sectionFollow', { sectionId: id, type })
    note.value = res?.msg || (res?.code === 1 ? '好了' : '操作没成功')
    if (res?.code === 1) await refresh()
  } finally {
    busy.value = false
  }
}

async function doSignin() {
  if (!token.value) {
    await navigateTo('/login')
    return
  }
  if (busy.value) return
  busy.value = true
  note.value = ''
  try {
    const sign = uid.value ? buildClaimSign(uid.value, 'section_signin') : {}
    const res = await bff.post<{ code: number; msg?: string; data?: StarSigninConfig }>('/api/task/sectionSignin', {
      sectionId: id,
      ...sign
    })
    note.value = res?.msg || (res?.code === 1 ? '签到成功' : '签到没成功')
    if (res?.code === 1) await refresh()
  } finally {
    busy.value = false
  }
}

function cut(text: string | undefined, n: number) {
  const s = plainText(text || '')
  return s.length > n ? s.slice(0, n) + '…' : s
}

useHead(() => ({
  title: info.value ? info.value.name + ' · ViceTable' : '圈子 · ViceTable',
  meta: [{ name: 'description', content: plainText(info.value?.text || 'GTA6 社区圈子').slice(0, 120) }]
}))
</script>

<template>
  <main>
    <section class="sch">
      <img v-if="backSrc" class="sch__bg" :src="backSrc" :alt="info?.name || '圈子封面'" fetchpriority="high" />
      <div class="sch__scrim" />
      <div class="container sch__inner">
        <p class="crumb sch__crumb"><a href="/">首页</a> / <a href="/#circles">圈子</a></p>

        <div class="sch__row">
          <span class="sch__face">
            <img v-if="info?.pic" :src="info.pic" :alt="info.name" />
            <template v-else>{{ (info?.name || '圈').slice(0, 1) }}</template>
          </span>
          <div class="sch__intro">
            <h1>{{ info?.name || '圈子' }}</h1>
            <p class="lead sch__lead">{{ cut(info?.text, 90) || '这个圈子的帖子都在下面。' }}</p>
          </div>
          <div class="sch__act">
            <button v-if="!joined" class="pill pill--fill nowrap" type="button" :disabled="busy" @click="toggleFollow">加入</button>
            <button v-else class="pill pill--quiet nowrap" type="button" :disabled="busy" @click="toggleFollow">已加入</button>
            <button v-if="signinOpen && !signed" class="pill nowrap" type="button" :disabled="busy" @click="doSignin">签到</button>
            <button v-else-if="signinOpen" class="pill pill--quiet nowrap" type="button" disabled>已签</button>
          </div>
        </div>

        <div class="sch__foot">
          <a v-if="moderators.length" class="sch__mods" :href="`/user/${moderators[0]?.uid}`">
            <span class="sch__avatars">
              <img v-for="m in moderators.slice(0, 4)" :key="'m' + m.uid" :src="m.userJson?.avatar || ''" :alt="m.userJson?.name || '圈主'" />
            </span>
            <span>{{ moderators.length }} 位圈主</span>
          </a>
          <p class="sch__nums">
            <span>{{ info?.postNum ?? total }} 条帖子</span>
            <span>签到 {{ signinDays }} 人</span>
            <span>{{ info?.followNum ?? 0 }} 人加入</span>
          </p>
        </div>

        <p v-if="note" class="sch__note">{{ note }}</p>
      </div>
    </section>

    <section class="section section--feed sch-feed">
      <div class="container">
        <div class="sch-tabs">
          <div class="sch-tabs__list">
            <button
              v-for="(o, i) in ORDERS"
              :key="o.key"
              type="button"
              class="sch-tabs__btn"
              :class="{ 'is-on': i === tab }"
              :disabled="busy"
              @click="switchTab(i)"
            >
              {{ o.label }}
            </button>
          </div>
          <a class="sch-tabs__rank" :href="`/rank?period=week&section=${id}`">本周榜单</a>
        </div>

        <div v-if="topList.length" class="sch-top">
          <p class="sch-top__label">置顶</p>
          <PostCard v-for="p in topList" :key="'t' + p.id" :post="p" />
        </div>

        <div v-if="posts.length" class="pcs">
          <PostCard v-for="p in posts" :key="'p' + p.id" :post="p" />
        </div>
        <p v-else class="empty">这个圈子还没有帖子。第一帖留给你。</p>

        <div v-if="posts.length && !done" class="more-row">
          <button class="pill" type="button" :disabled="busy" @click="loadMore">{{ busy ? '等' : '更多' }}</button>
        </div>

        <div class="sch-send">
          <a class="pill pill--fill" :href="`/compose?section=${id}`">在这个圈子发帖</a>
        </div>
      </div>
    </section>
  </main>
</template>