<script setup lang="ts">
import type { ChristmasTreeController, TreeLightMode } from '~/utils/christmasTree'

/**
 * 圣诞树彩蛋：把原项目里完整的 3D 圣诞树独立成一块透明 WebGL 画布，
 * 固定在左下角随页面滚动。Three.js 只在客户端动态加载，不进入首屏包。
 */

type Mode = TreeLightMode

const MODES: Mode[] = ['warm', 'wave', 'vintage', 'off']
const MODE_LABELS: Record<Mode, string> = {
  warm: '暖金星芒',
  wave: '流光波浪',
  vintage: '复古彩灯',
  off: '已熄灯',
}

const canvasEl = ref<HTMLCanvasElement | null>(null)
// Kept as a runtime URL (not a static template asset) so a missing fallback
// never blocks the WebGL bundle from compiling or hydrating in dev.
const fallbackUrl = '/christmas/tree-fallback.webp'
const ready = ref(false)
const failed = ref(false)
const fallbackFailed = ref(false)
const mode = ref<Mode>('warm')
const toast = ref('')
const showHint = ref(true)
const hoverKind = ref<'tree' | 'star' | ''>('')

let controller: ChristmasTreeController | null = null
let disposed = false
let hasInteracted = false
let pendingBurst = false
let toastTimer: ReturnType<typeof setTimeout> | undefined
let hintTimer: ReturnType<typeof setTimeout> | undefined

const modeLabel = computed(() => MODE_LABELS[mode.value])
const hintText = computed(() => {
  if (hoverKind.value === 'star') return mode.value === 'off' ? '点星重新点亮 · 接一场星光雨' : '点树顶星 · 触发星光魔法雨'
  if (hoverKind.value === 'tree') return `当前 ${modeLabel.value} · 点一下换灯`
  return '点树换灯 · 点星许愿'
})
const hintVisible = computed(() => ready.value && !failed.value && showHint.value && !toast.value)

function stopHint() {
  if (hintTimer) {
    clearTimeout(hintTimer)
    hintTimer = undefined
  }
  showHint.value = false
}

function scheduleHint(delay = 2200) {
  if (hintTimer) clearTimeout(hintTimer)
  hintTimer = setTimeout(() => {
    if (!hasInteracted && !hoverKind.value) showHint.value = false
  }, delay)
}

function enterHint(kind: 'tree' | 'star') {
  if (hasInteracted && toast.value) return
  if (hintTimer) {
    clearTimeout(hintTimer)
    hintTimer = undefined
  }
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
    toast.value = ''
  }, 2400)
}

function handleTreeClick() {
  hasInteracted = true
  hoverKind.value = ''
  stopHint()
  const index = MODES.indexOf(mode.value)
  const next = MODES[(index + 1) % MODES.length] || 'warm'
  mode.value = next
  controller?.setMode(next)
  if (next === 'off') {
    showToast('灯熄了 · 再点一下重新点亮')
  } else {
    showToast(`灯光 · ${MODE_LABELS[next]}`)
  }
}

function handleStarClick() {
  hasInteracted = true
  hoverKind.value = ''
  stopHint()
  if (mode.value === 'off') {
    mode.value = 'warm'
    controller?.setMode('warm')
  }
  if (controller) controller.burstStar()
  else pendingBurst = true
  showToast('星光魔法雨 ✨ 许个圣诞愿望吧')
}

onMounted(async () => {
  try {
    // 只在客户端按需拉取 Three.js；服务端不执行 WebGL。
    const { createChristmasTree } = await import('~/utils/christmasTree')
    if (disposed || !canvasEl.value) return
    const instance = await createChristmasTree(canvasEl.value, {
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    })
    if (disposed) {
      instance.dispose()
      return
    }
    controller = instance
    if (mode.value !== 'warm') instance.setMode(mode.value)
    if (pendingBurst) {
      pendingBurst = false
      instance.burstStar()
    }
    ready.value = true
    hintTimer = setTimeout(() => {
      if (!hasInteracted && !hoverKind.value) showHint.value = false
    }, 5600)
  } catch (error) {
    failed.value = true
    console.warn('[ChristmasTree] WebGL 圣诞树未能启动，使用静态图降级。', error)
  }
})

onBeforeUnmount(() => {
  disposed = true
  if (hintTimer) clearTimeout(hintTimer)
  if (toastTimer) clearTimeout(toastTimer)
  controller?.dispose()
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
    <img
      v-if="!ready && !fallbackFailed"
      class="xmas-tree__fallback"
      :src="fallbackUrl"
      alt=""
      aria-hidden="true"
      draggable="false"
      @error="fallbackFailed = true"
    >
    <canvas ref="canvasEl" class="xmas-tree__canvas" aria-hidden="true" />

    <button
      type="button"
      class="xmas-tree__hit xmas-tree__hit--tree"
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
