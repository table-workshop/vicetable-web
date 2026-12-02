<script setup lang="ts">
import type { FollowSpaceItem } from '~/types/follow'

defineProps<{
  item: FollowSpaceItem
  names: Record<string, string>
  origin: 'follow' | 'follow-me'
}>()
</script>

<template>
  <div class="ff-space">
    <FollowActor :actor="item.actor" action="发布了动态" :created="item.created" :origin="origin" />
    <SpaceItem :item="item.space" :names="names" :origin="origin" />
  </div>
</template>
