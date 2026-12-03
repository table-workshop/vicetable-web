<script setup lang="ts">
type PagerItem = number | 'gap'

const props = defineProps<{
  page: number
  totalPages: number
  total: number
  label: string
  busy?: boolean
}>()
const emit = defineEmits<{ change: [page: number] }>()

const current = computed(() => Math.min(Math.max(1, props.page), Math.max(1, props.totalPages)))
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

function go(next: number) {
  if (props.busy) return
  if (next < 1 || next > props.totalPages || next === props.page) return
  emit('change', next)
}
</script>

<template>
  <nav v-if="totalPages > 1" class="up-pager" aria-label="内容分页">
    <p class="up-pager__meta">
      第 <b>{{ current }}</b> / {{ totalPages }} 页
      <span>· 共 {{ total }} 条{{ label }}</span>
    </p>
    <div class="up-pager__controls">
      <button class="up-pager__step" type="button" :disabled="current <= 1 || busy" aria-label="上一页" @click="go(current - 1)">
        <AppIcon name="back" :size="14" />
        <span>上一页</span>
      </button>
      <ol class="up-pager__nums">
        <li v-for="item in items" :key="item">
          <span v-if="item === 'gap'" class="up-pager__gap" aria-hidden="true">…</span>
          <button
            v-else
            class="up-pager__num"
            :class="{ 'is-on': item === current }"
            type="button"
            :aria-current="item === current ? 'page' : undefined"
            :aria-label="`第 ${item} 页`"
            :disabled="busy"
            @click="go(item)"
          >
            {{ item }}
          </button>
        </li>
      </ol>
      <button class="up-pager__step" type="button" :disabled="current >= totalPages || busy" aria-label="下一页" @click="go(current + 1)">
        <span>下一页</span>
        <AppIcon name="chevron" :size="14" />
      </button>
    </div>
  </nav>
</template>
