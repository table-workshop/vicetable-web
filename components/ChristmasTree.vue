<script setup lang="ts">
import type { ChristmasTreeController, TreeLightMode } from '~/lib/christmas-tree'

/**
 * 圣诞树彩蛋：把原项目里完整的 3D 圣诞树独立成一块透明 WebGL 画布，
 * 固定在左下角随页面滚动。Three.js 只在客户端动态加载，不进入首屏包。
 */

type Mode = TreeLightMode
type HoverKind = 'tree' | 'star' | ''

const NEXT_MODE: Record<Mode, Mode> = {
  warm: 'wave',
  wave: 'vintage',
  vintage: 'off',
  off: 'warm',
}
const MODE_LABELS: Record<Mode, string> = {
  warm: '暖金星芒',
  wave: '流光波浪',
  vintage: '复古彩灯',
  off: '已熄灯',
}

const canvasEl = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)
const failed = ref(false)
const mode = ref<Mode>('warm')
const toast = ref('')
const showHint = ref(true)
const hoverKind = ref<HoverKind>('')

let controller: ChristmasTreeController | null = null
let disposed = false
let hasInteracted = false
let toastTimer: ReturnType<typeof setTimeout> | undefined
let hintTimer: ReturnType<typeof setTimeout> | undefined

const modeLabel = computed(() => MODE_LABELS[mode.value])
const hintText = computed(() => {
  if (hoverKind.value === 'star') return mode.value === 'off' ? '点星重新点亮 · 接一场星光雨' : '点树顶星 · 触发星光魔法雨'
  if (hoverKind.value === 'tree') return `当前 ${modeLabel.value} · 点一下换灯`
  return '点树换灯 · 点星许愿'
})
const hintVisible = computed(() => ready.value && !failed.value && showHint.value && !toast.value)

function clearHintTimer() {
  if (hintTimer) {
    clearTimeout(hintTimer)
    hintTimer = undefined
  }
}

function stopHint() {
  clearHintTimer()
  showHint.value = false
}

function scheduleHint(delay = 2200) {
  clearHintTimer()
  hintTimer = setTimeout(() => {
    hintTimer = undefined
    if (!hasInteracted && !hoverKind.value) showHint.value = false
  }, delay)
}

function enterHint(kind: Exclude<HoverKind, ''>) {
  if (hasInteracted && toast.value) return
  clearHintTimer()
  hoverKind.value = kind
  showHint.value = true
}

function leaveHint() {
  hoverKind.value = ''
  if (hasInteracted) {
    stopHint()
    return
  }
  scheduleHint()
}

function showToast(text: string) {
  toast.value = text
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastTimer = undefined
    toast.value = ''
  }, 2400)
}

function handleTreeClick() {
  if (!controller) return
  hasInteracted = true
  hoverKind.value = ''
  stopHint()
  const next = NEXT_MODE[mode.value]
  mode.value = next
  controller.setMode(next)
  showToast(next === 'off' ? '灯熄了 · 再点一下重新点亮' : `灯光 · ${MODE_LABELS[next]}`)
}

function handleStarClick() {
  if (!controller) return
  hasInteracted = true
  hoverKind.value = ''
  stopHint()
  if (mode.value === 'off') {
    mode.value = 'warm'
    controller.setMode('warm')
  }
  controller.burstStar()
  showToast('星光魔法雨 ✨ 许个圣诞愿望吧')
}

onMounted(async () => {
  try {
    // 只在客户端按需拉取 Three.js；服务端不执行 WebGL。
    const { createChristmasTree } = await import('~/lib/christmas-tree')
    if (disposed || !canvasEl.value) return
    const instance = await createChristmasTree(canvasEl.value)
    if (disposed) {
      instance.dispose()
      return
    }
    controller = instance
    ready.value = true
    scheduleHint(5600)
  } catch (error) {
    failed.value = true
    console.warn('[ChristmasTree] WebGL 初始化失败：', error)
  }
})

onBeforeUnmount(() => {
  disposed = true
  clearHintTimer()
  if (toastTimer) clearTimeout(toastTimer)
  if (controller) controller.dispose()
  controller = null
})
</script>

<template>
  <div
    class="xmas-tree"
    :class="{ 'is-ready': ready, 'is-off': mode === 'off', 'is-failed': failed }"
    role="group"
    aria-label="圣诞树彩蛋"
  >
    <canvas ref="canvasEl" class="xmas-tree__canvas" aria-hidden="true" />

    <button
      type="button"
      class="xmas-tree__hit xmas-tree__hit--tree"
      :disabled="!ready"
      :aria-label="`圣诞树彩蛋：当前${modeLabel}，点击切换灯光`"
      @click="handleTreeClick"
      @pointerenter="enterHint('tree')"
      @pointerleave="leaveHint"
      @focus="enterHint('tree')"
      @blur="leaveHint"
    >
      <span class="sr-only">切换圣诞树灯光</span>
    </button>
    <button
      type="button"
      class="xmas-tree__hit xmas-tree__hit--star"
      :disabled="!ready"
      :aria-label="mode === 'off' ? '点亮圣诞树与树顶星，触发星光魔法雨' : '点亮树顶星，触发星光魔法雨'"
      @click="handleStarClick"
      @pointerenter="enterHint('star')"
      @pointerleave="leaveHint"
      @focus="enterHint('star')"
      @blur="leaveHint"
    >
      <span class="sr-only">点亮树顶星</span>
    </button>

    <span class="xmas-tree__bubble xmas-tree__hint" :class="{ 'is-visible': hintVisible }" aria-hidden="true">
      {{ hintText }}
    </span>
    <span class="xmas-tree__bubble xmas-tree__toast" :class="{ 'is-visible': !!toast }" role="status" aria-live="polite">
      {{ toast }}
    </span>
  </div>
</template>
