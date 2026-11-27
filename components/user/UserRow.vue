<template>
  <NuxtLink class="mlist__user mlist__user--link" :to="`/user/${uid}`">
    <img class="mlist__avatar" :src="user.avatar || undefined" alt="" loading="lazy" decoding="async" />
    <div class="mlist__body">
      <p class="mlist__name">{{ user.name || '这位用户' }}</p>
      <p v-if="user.introduce" class="mlist__intro">{{ user.introduce }}</p>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { StarUser } from '~/types/starpro'

/** 关注/粉丝列表的一行：只负责把一位用户展示成可点的一行。 */
const props = defineProps<{ user: StarUser }>()

const uid = computed(() => Number(props.user?.uid || 0))
</script>