<template>
  <NuxtLink class="mlist__user mlist__user--link" :to="`/user/${uid}`">
    <img v-if="user.avatar" class="mlist__avatar" :src="user.avatar" alt="" loading="lazy" decoding="async" />
    <span v-else class="mlist__avatar mlist__avatar--text">{{ initial }}</span>
    <div class="mlist__body">
      <p class="mlist__name">{{ user.name || '这位用户' }}</p>
      <p v-if="user.introduce" class="mlist__intro">{{ user.introduce }}</p>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { StarUser } from '~/types/starpro'
import { firstGlyph } from '~/utils/text'

/** 关注/粉丝列表的一行：只负责把一位用户展示成可点的一行。 */
const props = defineProps<{ user: StarUser }>()

const uid = computed(() => Number(props.user?.uid || 0))
/** 首字按码点取，emoji 昵称不会被截成半个字符 */
const initial = computed(() => firstGlyph(props.user?.name))
</script>