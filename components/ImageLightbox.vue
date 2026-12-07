<template>
  <Teleport to="body">
    <Transition name="imgview">
      <div
        v-if="state.open"
        class="imgview"
        role="dialog"
        aria-modal="true"
        aria-label="图片预览"
        @click.self="close"
      >
        <div class="imgview__top">
          <span v-if="count > 1" class="imgview__count">{{ state.index + 1 }} / {{ count }}</span>
          <span v-else class="imgview__count">图片预览</span>
          <button
            ref="closeButton"
            class="imgview__close"
            type="button"
            title="关闭预览（Esc）"
            aria-label="关闭图片预览"
            @click.stop="close"
          >
            <AppIcon name="close" :size="22" />
          </button>
        </div>

        <button
          v-if="count > 1"
          class="imgview__nav imgview__nav--prev"
          type="button"
          title="上一张（←）"
          aria-label="上一张"
          @click.stop="previous"
        >
          <AppIcon name="chevron" :size="28" />
        </button>

        <div
          class="imgview__stage"
          @click.self="close"
          @wheel.prevent="onWheel"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="endDrag"
        >
          <img
            v-if="current"
            :key="current.src"
            class="imgview__img"
            :class="{ 'is-dragging': dragging }"
            :src="current.src"
            :alt="current.alt || '图片预览'"
            :style="{ transform: imageTransform }"
            draggable="false"
            @dragstart.prevent
            @click.stop
            @dblclick.stop="toggleZoom"
            @error="failed = true; loading = false"
            @load="failed = false; loading = false"
          />
          <div v-if="loading" class="imgview__loading" role="status" aria-live="polite">
            <span class="imgview__spinner" aria-hidden="true" />
            <span>图片加载中</span>
          </div>
          <p v-if="failed" class="imgview__error">图片加载失败</p>
        </div>

        <button
          v-if="count > 1"
          class="imgview__nav imgview__nav--next"
          type="button"
          title="下一张（→）"
          aria-label="下一张"
          @click.stop="next"
        >
          <AppIcon name="chevron" :size="28" />
        </button>

        <div class="imgview__bar" @click.stop>
          <div class="imgview__zoom" role="group" aria-label="缩放">
            <button
              class="imgview__zoombtn"
              type="button"
              title="缩小"
              aria-label="缩小"
              :disabled="state.scale <= minScale"
              @click="zoomBy(-step)"
            >
              −
            </button>
            <button
              class="imgview__percent"
              type="button"
              title="重置为 100%"
              @click="resetZoom"
            >
              {{ Math.round(state.scale * 100) }}%
            </button>
            <button
              class="imgview__zoombtn"
              type="button"
              title="放大"
              aria-label="放大"
              :disabled="state.scale >= maxScale"
              @click="zoomBy(step)"
            >
              +
            </button>
          </div>
          <span class="imgview__hint">滚轮缩放 · 拖动查看 · 双击复位</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const {
  state,
  current,
  count,
  minScale,
  maxScale,
  step,
  close,
  next,
  previous,
  zoomBy,
  resetZoom,
  toggleZoom
} = useImagePreview()

const closeButton = ref<HTMLButtonElement | null>(null)
const failed = ref(false)
const loading = ref(false)
const dragging = ref(false)

let lastActive: HTMLElement | null = null
let pointerId = -1
let startX = 0
let startY = 0
let originX = 0
let originY = 0

const imageTransform = computed(
  () => `translate3d(${state.value.x}px, ${state.value.y}px, 0) scale(${state.value.scale})`
)

function onKeydown(ev: KeyboardEvent) {
  if (!state.value.open) return
  if (ev.key === 'Escape') {
    ev.preventDefault()
    close()
    return
  }
  if (ev.key === 'ArrowLeft') {
    ev.preventDefault()
    previous()
    return
  }
  if (ev.key === 'ArrowRight') {
    ev.preventDefault()
    next()
    return
  }
  if (ev.key === '+' || ev.key === '=') {
    ev.preventDefault()
    zoomBy(step)
    return
  }
  if (ev.key === '-') {
    ev.preventDefault()
    zoomBy(-step)
    return
  }
  if (ev.key === '0') {
    ev.preventDefault()
    resetZoom()
  }
}

function onWheel(ev: WheelEvent) {
  zoomBy(ev.deltaY > 0 ? -step : step)
}

function startDrag(ev: PointerEvent) {
  if (!state.value.open || state.value.scale <= 1 || ev.button !== 0) return
  dragging.value = true
  pointerId = ev.pointerId
  startX = ev.clientX
  startY = ev.clientY
  originX = state.value.x
  originY = state.value.y
  ;(ev.currentTarget as HTMLElement | null)?.setPointerCapture?.(ev.pointerId)
}

function moveDrag(ev: PointerEvent) {
  if (!dragging.value || ev.pointerId !== pointerId) return
  state.value.x = originX + ev.clientX - startX
  state.value.y = originY + ev.clientY - startY
}

function endDrag(ev: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  ;(ev.currentTarget as HTMLElement | null)?.releasePointerCapture?.(ev.pointerId)
  pointerId = -1
}

watch(
  () => state.value.open,
  async (open) => {
    if (!import.meta.client) return
    if (open) {
      lastActive = document.activeElement as HTMLElement | null
      failed.value = false
      loading.value = true
      await nextTick()
      closeButton.value?.focus({ preventScroll: true })
    } else {
      lastActive?.focus?.({ preventScroll: true })
      lastActive = null
    }
  }
)

watch(
  () => state.value.index,
  () => {
    failed.value = false
    loading.value = true
    resetZoom()
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (state.value.open) close()
})
</script>
