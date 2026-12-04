<template>
  <MeSubpage
    title="粉丝列表"
    lead="关注你的人都在这里。点进主页，回访一下最近的新朋友。"
    icon="heart"
    active="fans"
    :nav="!target"
    :crumbs="crumb"
    :stats="stats"
  >
    <section class="mp-panel mp-panel--flush">
      <div class="mp-resultline">
        <span>{{ target ? `${targetName || 'TA'} 的粉丝` : '我的粉丝' }}</span>
        <span v-if="loaded">已载入 {{ items.length }} 人</span>
        <span v-else>正在整理</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="4" />

      <MeEmpty
        v-else-if="!items.length && note"
        icon="lock"
        title="粉丝列表没有取回来"
        :lead="note"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="reload">再试一次</button>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && !items.length"
        icon="heart"
        title="还没有粉丝"
        lead="多发几篇有内容的帖子，或者去圈子里认识新朋友。"
      >
        <template #actions>
          <NuxtLink class="mp-btn mp-btn--primary" to="/compose">去发帖</NuxtLink>
        </template>
      </MeEmpty>

      <ul v-else class="mp-user-list">
        <li v-for="row in items" :key="row.userJson.uid" class="mp-user-item">
          <UserRow :user="row.userJson" origin="me-fans" />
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
        <h2>让更多人认识你</h2>
        <p>完善头像和简介，持续发布有价值的内容，粉丝会慢慢积累起来。</p>
        <NuxtLink class="mp-textlink" to="/settings/profile">完善资料 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section v-if="auth.user?.uid" class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="link" :size="18" /></span>
        <h2>我的关注</h2>
        <p>看看你主动关注的人，管理自己的信息流。</p>
        <NuxtLink class="mp-textlink" to="/me/follows">查看关注 <AppIcon name="chevron" :size="13" /></NuxtLink>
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
const crumb = computed(() => [
  { label: '首页', to: '/' },
  ...(target
    ? [{ label: '用户' }, { label: targetName.value || '用户', to: `/user/${target}?from=user` }]
    : [{ label: '我的', to: '/me' }]),
  { label: '粉丝列表' },
])

const { list } = useUserFollowList('fan', target)
const { items, loading, done, loaded, note, more, reload } = list

await list.reload()

const stats = computed(() => [
  { label: '列表类型', value: target ? 'TA 的粉丝' : '我的粉丝' },
  { label: '已载入', value: items.value.length, unit: '人' },
  { label: '范围', value: target ? '公开资料' : '关注我的人' },
])

useHead({ title: '粉丝列表 · ViceTable' })
</script>
