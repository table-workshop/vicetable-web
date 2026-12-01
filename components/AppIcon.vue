<template>
  <svg
    class="icon"
    :class="`icon--${name}`"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    :fill="filled ? 'currentColor' : 'none'"
    stroke="currentColor"
    :stroke-width="filled ? 0 : strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, i) in paths" :key="i" :d="d" />
  </svg>
</template>

<script setup lang="ts">
/**
 * 站内统一线性图标。用本地 SVG，不引外部图标库，颜色跟随 currentColor。
 * 只画真正需要图形化的入口；正文/表头/价格等语义文字保持文字。
 */
const props = withDefaults(defineProps<{
  name: string
  size?: number | string
  strokeWidth?: number
  filled?: boolean
}>(), {
  size: 18,
  strokeWidth: 1.7,
  filled: false
})

const ICONS: Record<string, string[]> = {
  home: ['M3 10.8 12 3l9 7.8', 'M5 9.8V21h14V9.8', 'M9 21v-6h6v6'],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  trophy: ['M8 4h8v5a4 4 0 0 1-8 0z', 'M8 6H4v2a4 4 0 0 0 4 4', 'M16 6h4v2a4 4 0 0 1-4 4', 'M12 13v5', 'M8 21h8', 'M9 18h6'],
  bag: ['M6 8h12l1 12H5z', 'M9 8V6a3 3 0 0 1 6 0v2'],
  bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9', 'M10 21h4'],
  search: ['M20 20l-4.5-4.5', 'M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4z'],
  message: ['M21 12a8 8 0 0 1-8 8H7l-4 3 1-5a8 8 0 1 1 17-6z', 'M8 10h8', 'M8 14h5'],
  plus: ['M12 5v14', 'M5 12h14'],
  heart: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z'],
  comment: ['M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.5A8.5 8.5 0 1 1 21 11.5z', 'M8 11h8', 'M8 15h5'],
  eye: ['M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  share: ['M4 12v8h16v-8', 'M16 6l-4-4-4 4', 'M12 2v13'],
  bookmark: ['M6 3h12v18l-6-4-6 4z'],
  more: ['M6 12h.01', 'M12 12h.01', 'M18 12h.01'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  check: ['M20 6 9 17l-5-5'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  back: ['M19 12H5', 'M12 19l-7-7 7-7'],
  chevron: ['m9 18 6-6-6-6'],
  down: ['m6 9 6 6 6-6'],
  lock: ['M5 10h14v10H5z', 'M8 10V7a4 4 0 0 1 8 0v3'],
  wallet: ['M3 6h16a2 2 0 0 1 2 2v10H3z', 'M3 6a2 2 0 0 1 2-2h12', 'M16 12h.01'],
  user: ['M20 21a8 8 0 0 0-16 0', 'M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'],
  image: ['M3 4h18v16H3z', 'M8 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'm21 15-5-5L5 20'],
  upload: ['M12 16V4', 'm7 9 5-5 5 5', 'M4 20h16'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  pin: ['M12 21s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12z', 'M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  flame: ['M12 22c4 0 7-2.7 7-6.5 0-3.2-2-5.5-3.5-7.5-.8 2-2 2.8-3 2.8.5-3-1-6-3.5-8 .2 3-4 5.2-4 9.7C5 19.3 8 22 12 22z'],
  gift: ['M3 9h18v4H3z', 'M5 13v8h14v-8', 'M12 9v12', 'M12 9C9 9 7.5 7.8 7.5 6A2.5 2.5 0 0 1 12 4.5 2.5 2.5 0 0 1 16.5 6C16.5 7.8 15 9 12 9z'],
  shield: ['M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z', 'm8.5 12 2.4 2.4L16 9.5'],
  crown: ['M3 8l4 3 5-6 5 6 4-3-2 11H5z', 'M5 22h14'],
  send: ['M22 2 11 13', 'M22 2 15 22l-4-9-9-4z'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
  link: ['M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.5 1.5', 'M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7L13 18'],
  reply: ['M9 17l-5-5 5-5', 'M4 12h10a6 6 0 0 1 6 6v2'],
  filter: ['M4 6h16', 'M7 12h10', 'M10 18h4'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  settings: ['M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1z']
}

const paths = computed(() => ICONS[props.name] || ICONS.more)
</script>
