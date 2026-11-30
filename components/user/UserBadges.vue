<template>
  <span v-if="(showLevel && level > 0) || (showVip && vipOn)" class="ubadges" aria-label="用户身份">
    <UserLevelBadge v-if="showLevel" :level="level" />
    <UserVipBadge v-if="showVip && vipOn" />
  </span>
</template>

<script setup lang="ts">
/** 名字后的身份徽章：等级图 + VIP 动图；蓝V单独叠头像 */
const props = withDefaults(defineProps<{
  level?: number
  vip?: boolean | number
  showLevel?: boolean
  showVip?: boolean
}>(), {
  level: 0,
  vip: false,
  showLevel: true,
  showVip: true
})

const vipOn = computed(() => Number(props.vip || 0) > 0)
</script>
