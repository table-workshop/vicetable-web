<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">← 我的</NuxtLink>
      <h1 class="mlist__title">我的邀请</h1>
    </header>

    <p v-if="!loaded" class="mlist__state">正在取…</p>
    <template v-else>
      <p v-if="!enabled" class="mlist__state">{{ note || '邀请功能暂未开启。' }}</p>
      <section v-else class="inv-card">
        <p class="inv-card__label">我的邀请码</p>
        <p class="inv-card__code">{{ code || '——' }}</p>
        <button class="pill" type="button" :disabled="!code" @click="copyCode">复制邀请码</button>
        <p v-if="count >= 0" class="inv-card__count">已邀请 {{ count }} 人</p>
      </section>

      <template v-if="enabled">
        <h2 class="mlist__title inv-sub">邀请记录</h2>
        <p v-if="loading && !loadedList" class="mlist__state">正在取…</p>
        <p v-else-if="!items.length" class="mlist__state">还没有邀请记录。</p>
        <ul v-else class="mlist__rows">
          <li v-for="user in items" :key="user.uid" class="mlist__row">
            <UserRow :user="user" />
          </li>
        </ul>
        <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
          {{ loading ? '正在加载' : '加载更多' }}
        </button>
      </template>

      <p v-if="note" class="mlist__note">{{ note }}</p>
    </template>
  </main>
</template>

<script setup lang="ts">
/** 我的邀请。对齐 App `pages/user/invite.vue` 的邀请码、统计与受邀列表。 */
definePageMeta({ middleware: 'auth' })

const { code, enabled, loaded, count, note, list, load, copyCode } = useInvite()
const { items, loading, done, loaded: loadedList, more } = list

await load()

useHead({ title: '我的邀请 · ViceTable' })
</script>