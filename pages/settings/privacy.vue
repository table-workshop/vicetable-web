<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/settings">←</NuxtLink>
      <h1 class="mlist__title">隐私设置</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取隐私设置…</p>

    <template v-else>
      <p v-if="note" class="st-note" :class="{ 'is-bad': noteBad }">{{ note }}</p>

      <ul class="st-list">
        <li class="st-row">
          <span class="st-row__text">
            <span class="st-row__label">展示我的关注列表</span>
            <span class="st-row__desc">关掉后，别人看不到你关注了谁。</span>
          </span>
          <button
            class="st-sw"
            :class="{ 'is-on': fan }"
            type="button"
            role="switch"
            aria-label="展示我的关注列表"
            :aria-checked="fan"
            :disabled="saving !== ''"
            @click="toggleFan"
          >
            <span class="st-sw__knob" />
          </button>
        </li>
        <li class="st-row">
          <span class="st-row__text">
            <span class="st-row__label">展示我的粉丝列表</span>
            <span class="st-row__desc">关掉后，别人看不到谁关注了你。</span>
          </span>
          <button
            class="st-sw"
            :class="{ 'is-on': follow }"
            type="button"
            role="switch"
            aria-label="展示我的粉丝列表"
            :aria-checked="follow"
            :disabled="saving !== ''"
            @click="toggleFollow"
          >
            <span class="st-sw__knob" />
          </button>
        </li>
      </ul>

      <p class="st-note">关掉只影响别人看你的列表，你自己照样能看。</p>
    </template>
  </main>
</template>

<script setup lang="ts">
import { useSocialPrivacy } from '~/composables/useSocialPrivacy'

definePageMeta({ middleware: 'auth' })

const { fan, follow, loading, loaded, note, noteBad, saving, load, toggleFan, toggleFollow } =
  useSocialPrivacy()

await load()
useHead({ title: '隐私设置 · ViceTable' })
</script>