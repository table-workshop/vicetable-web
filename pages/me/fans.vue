<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" :to="backTo">← {{ backLabel }}</NuxtLink>
      <h1 class="mlist__title">粉丝列表</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="row in items" :key="row.userJson.uid" class="mlist__row">
        <UserRow :user="row.userJson" />
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 粉丝列表。对齐 App `pages/user/fanList.vue`（SProUsers/fanList，带 token 但不强求）：
 * 看别人的粉丝匿名也能取（App 传空 token 照样请求），只有看自己的粉丝要登录。
 */
definePageMeta({
  middleware: [
    (to) => {
      if (to.query.uid) return
      if (useAuth().logged) return
      return navigateTo('/login?from=' + encodeURIComponent(to.fullPath))
    }
  ]
})

const route = useRoute()
/** 从主页点粉丝数字进来会带 uid；不带就是看自己的 */
const target = Number(route.query.uid || 0)
const backTo = target ? `/user/${target}` : '/me'
const backLabel = target ? '← 用户' : '← 我的'

const { list } = useUserFollowList('fan', target)
const { items, loading, done, loaded, note, more } = list

await list.reload()

useHead({ title: '粉丝列表 · ViceTable' })
</script>