<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '设置', to: '/settings' }, { label: '隐私设置' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">隐私设置</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取隐私设置…</p>

    <p v-else-if="!loaded" class="st-note is-bad">
      {{ note || '隐私设置没取回来。' }}
      <button class="mlist__actbtn" type="button" @click="load">重试</button>
    </p>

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
            :class="{ 'is-on': followVisible }"
            type="button"
            role="switch"
            aria-label="展示我的关注列表"
            :aria-checked="followVisible"
            :disabled="saving !== ''"
            @click="toggleFollow"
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
            :class="{ 'is-on': fanVisible }"
            type="button"
            role="switch"
            aria-label="展示我的粉丝列表"
            :aria-checked="fanVisible"
            :disabled="saving !== ''"
            @click="toggleFan"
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

const { fanVisible, followVisible, loading, loaded, note, noteBad, saving, load, toggleFan, toggleFollow } =
  useSocialPrivacy()

await load()
useHead({ title: '隐私设置 · ViceTable' })
</script>