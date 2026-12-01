<script setup lang="ts">
import type { FollowSpaceItem } from '~/types/follow'

defineProps<{
  item: FollowSpaceItem
  names: Record<string, string>
}>()
</script>

<template>
  <div class="ff-space">
    <FollowActor :actor="item.actor" action="发布了动态" :created="item.created" />
    <SpaceItem :item="item.space" :names="names" />
  </div>
</template>
