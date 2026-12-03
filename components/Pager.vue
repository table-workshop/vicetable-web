<template>
  <nav v-if="totalPages > 1" class="pager" aria-label="主题分页">
    <p class="pager__meta">
      第 <b>{{ current }}</b> / {{ totalPages }} 页
      <span v-if="total !== undefined">· 共 {{ total }} 条{{ label || '' }}</span>
    </p>

    <div class="pager__controls">
      <NuxtLink
        v-if="current > 1"
        class="pager__step"
        :to="toPage(current - 1)"
        rel="prev"
        aria-label="上一页"
        @click="emit('navigate')"
      >
        <AppIcon name="back" :size="14" />
        <span>上一页</span>
      </NuxtLink>
      <span v-else class="pager__step is-disabled" aria-disabled="true">
        <AppIcon name="back" :size="14" />
        <span>上一页</span>
      </span>

      <ol class="pager__nums">
        <li v-for="item in items" :key="item">
          <span v-if="item === 'gap'" class="pager__gap" aria-hidden="true">…</span>
          <span v-else-if="item === current" class="pager__num is-on" aria-current="page">{{ item }}</span>
          <NuxtLink v-else class="pager__num" :to="toPage(item)" :aria-label="`第 ${item} 页`" @click="emit('navigate')">{{ item }}</NuxtLink>
        </li>
      </ol>

      <NuxtLink
        v-if="current < totalPages"
        class="pager__step"
        :to="toPage(current + 1)"
        rel="next"
        aria-label="下一页"
        @click="emit('navigate')"
      >
        <span>下一页</span>
        <AppIcon name="chevron" :size="14" />
      </NuxtLink>
      <span v-else class="pager__step is-disabled" aria-disabled="true">
        <span>下一页</span>
        <AppIcon name="chevron" :size="14" />
      </span>
    </div>
  </nav>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

type PagerItem = number | 'gap'

const emit = defineEmits<{ navigate: [] }>()

const props = defineProps<{
  page: number
  totalPages: number
  toPage: (page: number) => RouteLocationRaw
  total?: number
  label?: string
}>()

const current = computed(() => Math.min(Math.max(1, props.page), Math.max(1, props.totalPages)))

/** 首尾固定、当前页附近展开；页数多时用省略号收拢。 */
const items = computed<PagerItem[]>(() => {
  const total = props.totalPages
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const out: PagerItem[] = [1]
  let start = Math.max(2, current.value - 1)
  let end = Math.min(total - 1, current.value + 1)

  if (current.value <= 4) {
    start = 2
    end = 5
  }
  if (current.value >= total - 3) {
    start = total - 4
    end = total - 1
  }

  if (start > 2) out.push('gap')
  for (let n = start; n <= end; n++) out.push(n)
  if (end < total - 1) out.push('gap')
  out.push(total)
  return out
})
</script>
