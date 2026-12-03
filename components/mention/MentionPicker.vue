<script setup lang="ts">
/**
 * @ 提及选人面板（App `components/mention-at-picker`）：最近聊天 + 昵称搜索，多选后一次插入。
 * 取数与选择状态在 `useMentionPicker`，拼接协议在 `utils/mention`，这里只做交互与呈现。
 */
import type { MentionUser } from '~/utils/mention'

const emit = defineEmits<{ confirm: [users: MentionUser[]]; close: [] }>()

const picker = useMentionPicker()
const { key, loading, hasMore, selected, rows, emptyText } = picker

const searchEl = ref<HTMLInputElement | null>(null)

onMounted(() => {
  void picker.loadRecent()
  // 面板一开就能打字：App 打开选人时同样直接弹键盘
  void nextTick(() => searchEl.value?.focus())
})

function confirm() {
  if (!selected.value.length) return
  emit('confirm', picker.take())
}
</script>

<template>
  <div class="at-pick" role="dialog" aria-label="选择要提及的人">
    <div class="at-pick__head">
      <div class="searchbox searchbox--compact at-pick__search">
        <AppIcon class="searchbox__icon" name="search" :size="15" />
        <input
          id="at-pick-key"
          ref="searchEl"
          v-model="key"
          type="search"
          placeholder="搜索昵称"
          aria-label="搜索用户"
          autocomplete="off"
          @keydown.enter.prevent
        />
        <button v-if="key" class="searchbox__clear" type="button" aria-label="清空搜索" @click="key = ''">
          <AppIcon name="close" :size="12" />
        </button>
      </div>
      <button type="button" class="pill pill--fill nowrap" :disabled="!selected.length" @click="confirm">
        确定{{ selected.length ? ` ${selected.length}` : '' }}
      </button>
      <button type="button" class="pill pill--quiet nowrap" @click="emit('close')">关闭</button>
    </div>

    <ul v-if="rows.length" class="at-pick__list">
      <li v-for="user in rows" :key="user.uid">
        <button
          type="button"
          class="at-pick__item"
          :class="{ 'is-on': picker.isOn(user.uid) }"
          :aria-pressed="picker.isOn(user.uid)"
          @click="picker.toggle(user)"
        >
          <img :src="user.avatar" :alt="user.name" loading="lazy" />
          <span>{{ user.name }}</span>
          <span class="at-pick__tick" aria-hidden="true">✓</span>
        </button>
      </li>
    </ul>
    <p v-else class="at-pick__empty">{{ emptyText }}</p>

    <button
      v-if="hasMore"
      type="button"
      class="pill pill--quiet at-pick__more nowrap"
      :disabled="loading"
      @click="picker.loadMore()"
    >
      {{ loading ? '加载中' : '加载更多' }}
    </button>
  </div>
</template>