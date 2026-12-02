<script setup lang="ts">
import type { StarUser } from '~/types/starpro'
import { formatDate, levelOf } from '~/utils/formatApp'
import { userDisplayName } from '~/utils/mention'

const props = defineProps<{
  actor: StarUser
  action: string
  created: number
  origin?: string
}>()

const uid = computed(() => Number(props.actor?.uid || 0))
const name = computed(() => userDisplayName(props.actor) || '用户已注销')
const href = computed(() => (uid.value ? `/user/${uid.value}${props.origin ? `?from=${props.origin}` : ''}` : '/'))
const level = computed(() => levelOf(props.actor?.experience))
const verified = computed(() => Number(props.actor?.lvrz || 0) === 1)
const initial = computed(() => (name.value || '?').slice(0, 1).toUpperCase())
</script>

<template>
  <header class="ff-actor">
    <NuxtLink class="ff-actor__ava" :to="href" :aria-label="name">
      <img v-if="actor.avatar" :src="actor.avatar" :alt="name" loading="lazy" decoding="async">
      <span v-else aria-hidden="true">{{ initial }}</span>
      <UserVerifyBadge v-if="verified" :verified-name="actor.lvrzName" />
    </NuxtLink>

    <div class="ff-actor__body">
      <div class="ff-actor__line">
        <NuxtLink class="ff-actor__who" :to="href">{{ name }}</NuxtLink>
        <UserBadges :level="level" :vip="actor.isvip" />
        <span class="ff-actor__action">{{ action }}</span>
      </div>
      <time class="ff-actor__time" :datetime="String(created)">{{ formatDate(created) }}</time>
    </div>
  </header>
</template>
