<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '设置', to: '/settings' }, { label: '输入设置' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">输入设置</h1>
    </header>

    <p v-if="!ready" class="mlist__state">正在读取本机设置…</p>

    <template v-else>
      <ul class="st-list">
        <li class="st-row">
          <span class="st-row__text">
            <span class="st-row__label">回车发送</span>
            <span class="st-row__desc">关掉后回车只换行，发送要点按钮。</span>
          </span>
          <button
            class="st-sw"
            :class="{ 'is-on': enterToSend }"
            type="button"
            role="switch"
            aria-label="回车发送"
            :aria-checked="enterToSend"
            @click="setEnterToSend(!enterToSend)"
          >
            <span class="st-sw__knob" />
          </button>
        </li>
        <li class="st-row">
          <span class="st-row__text">
            <span class="st-row__label">表情连续输入</span>
            <span class="st-row__desc">开着时选完表情面板不收起，可以连着挑。</span>
          </span>
          <button
            class="st-sw"
            :class="{ 'is-on': emojiStay }"
            type="button"
            role="switch"
            aria-label="表情连续输入"
            :aria-checked="emojiStay"
            @click="setEmojiStay(!emojiStay)"
          >
            <span class="st-sw__knob" />
          </button>
        </li>
      </ul>

      <p class="st-note">这两项只保存在这台设备，换浏览器要重设。</p>
    </template>
  </main>
</template>

<script setup lang="ts">
import { useInputSettings } from '~/composables/useInputSettings'

definePageMeta({ middleware: 'auth' })

const { prefs, ready, hydrate, setEnterToSend, setEmojiStay } = useInputSettings()

const enterToSend = computed(() => prefs.value.enterToSend)
const emojiStay = computed(() => prefs.value.emojiStay)

onMounted(hydrate)
useHead({ title: '输入设置 · ViceTable' })
</script>