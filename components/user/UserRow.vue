<template>
  <NuxtLink class="mlist__user mlist__user--link" :to="href">
    <img v-if="user.avatar" class="mlist__avatar" :src="user.avatar" alt="" loading="lazy" decoding="async" />
    <span v-else class="mlist__avatar mlist__avatar--text">{{ initial }}</span>
    <div class="mlist__body">
      <p class="mlist__name">{{ name }}<UserBadges :level="level" :vip="vip" /></p>
      <p v-if="sub" class="mlist__intro">{{ sub }}</p>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { StarUser } from '~/types/starpro'
import { levelOf } from '~/utils/formatApp'
import { firstGlyph } from '~/utils/text'

/**
 * 关注/粉丝/邀请列表的一行：把一位用户展示成可点的一行。
 * `meta` 是关系时间之类的副标题（邀请记录用），不传时退回用户签名。
 */
const props = defineProps<{ user: StarUser; meta?: string; origin?: 'me-follows' }>()

const uid = computed(() => Number(props.user?.uid || 0))
const href = computed(() => `/user/${uid.value}${props.origin ? `?from=${props.origin}` : ''}`)
/** 昵称口径同 App：screenName → name → UID，兜底文案只在两者都空时出现 */
const name = computed(() => {
  const u = props.user
  return u?.screenName || u?.name || (uid.value ? `UID ${uid.value}` : '这位用户')
})
/** 首字按码点取，emoji 昵称不会被截成半个字符 */
const initial = computed(() => firstGlyph(name.value))
/** App 关注/粉丝行在昵称后挂 VIP 标（`isVIP`），这里同判据 */
const vip = computed(() => Number(props.user?.isvip || 0) > 0)
const level = computed(() => levelOf(props.user?.experience))
/** 传了 meta 就只显示 meta（邀请记录时间可能为空，此时留白，不回落到签名） */
const sub = computed(() => (props.meta !== undefined ? props.meta : props.user?.introduce || ''))
</script>