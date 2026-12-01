<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '设置', to: '/settings' }, { label: '消息通知' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">消息通知</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取通知设置…</p>

    <template v-else>
      <p v-if="note" class="st-note" :class="{ 'is-bad': noteBad }">{{ note }}</p>

      <section v-for="g in groups" :key="g.key || g.name" class="st-group">
        <h2 v-if="g.name" class="st-group__name">{{ g.name }}</h2>
        <ul class="st-list">
          <li v-for="it in g.items" :key="it.key" class="st-row">
            <span class="st-row__text">
              <span class="st-row__label">{{ it.name || it.key }}</span>
            </span>
            <button
              class="st-sw"
              :class="{ 'is-on': it.enabled === 1 }"
              type="button"
              role="switch"
              :aria-checked="it.enabled === 1"
              :aria-label="it.name || it.key"
              :disabled="saving !== ''"
              @click="flip(it)"
            >
              <span class="st-sw__knob" />
            </button>
          </li>
        </ul>
      </section>

      <p v-if="loaded && !total" class="mlist__state">站点没有可调的通知项。</p>
    </template>
  </main>
</template>

<script setup lang="ts">
import { useNotifySettings } from '~/composables/useNotifySettings'

definePageMeta({ middleware: 'auth' })

const { groups, total, loading, loaded, note, noteBad, saving, load, toggle: flip } = useNotifySettings()

await load()
useHead({ title: '消息通知 · ViceTable' })
</script>