<template>
  <MeSubpage
    :title="listLabel"
    :lead="target ? '看看 TA 正在关注谁，点进主页就能继续了解。' : '你关注的人会出现在这里，按最近关注排序。'"
    icon="link"
    active="follows"
    :nav="!target"
    :crumbs="crumb"
    :stats="stats"
  >
    <section class="mp-panel mp-panel--flush">
      <div class="mp-resultline">
        <span>{{ target ? `${targetName || 'TA'} 的关注` : '我的关注' }}</span>
        <span v-if="loaded">已载入 {{ items.length }} 人</span>
        <span v-else>正在整理</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="4" />

      <MeEmpty
        v-else-if="!items.length && note"
        icon="lock"
        title="关注列表没有取回来"
        :lead="note"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="reload">再试一次</button>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && !items.length"
        icon="link"
        title="还没有关注任何人"
        lead="去榜单和圈子里逛逛，遇到有趣的人就关注一下。"
      >
        <template #actions>
          <NuxtLink class="mp-btn mp-btn--primary" to="/rank/users">看看用户榜</NuxtLink>
        </template>
      </MeEmpty>

      <ul v-else class="mp-user-list">
        <li v-for="row in items" :key="row.userJson.uid" class="mp-user-item">
          <UserRow :user="row.userJson" origin="me-follows" />
        </li>
      </ul>

      <div v-if="items.length && !done" class="mp-more-wrap">
        <button class="mp-more" type="button" :disabled="loading" @click="more">
          {{ loading ? '正在加载' : '加载更多' }}
        </button>
      </div>
      <p v-if="items.length && note" class="mp-note">{{ note }}</p>
    </section>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="user" :size="18" /></span>
        <h2>关注与粉丝</h2>
        <p>关注是主动订阅，粉丝是关注你的人。两个列表都只展示公开资料。</p>
        <NuxtLink class="mp-textlink" to="/me/fans">查看粉丝 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section v-if="auth.user?.uid" class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="user" :size="18" /></span>
        <h2>我的主页</h2>
        <p>回到个人主页，查看帖子、动态和社区档案。</p>
        <NuxtLink class="mp-textlink" :to="`/user/${auth.user.uid}`">打开主页 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'uid-or-auth' })

const route = useRoute()
const auth = useAuth()
const target = Number(route.query.uid || 0)
const targetName = target ? await useUserName(target) : ref('')
const listLabel = computed(() => (target ? '关注列表' : '我的关注'))
const crumb = computed(() => [
  { label: '首页', to: '/' },
  ...(target
    ? [{ label: '用户' }, { label: targetName.value || '用户', to: `/user/${target}?from=user` }]
    : [{ label: '我的', to: '/me' }]),
  { label: listLabel.value },
])

const { list } = useUserFollowList('follow', target)
const { items, loading, done, loaded, note, more, reload } = list

await list.reload()

const stats = computed(() => [
  { label: '列表类型', value: listLabel.value },
  { label: '已载入', value: items.value.length, unit: '人' },
  { label: '范围', value: target ? 'TA 的关注' : '我的关注' },
])

useHead({ title: computed(() => `${listLabel.value} · ViceTable`) })
</script>
