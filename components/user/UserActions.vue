<script setup lang="ts">
const props = defineProps<{
  mySelf: boolean
  followed: boolean
  busy: boolean
  peerUid: number
  peerName: string
  reportTo: string
}>()

const emit = defineEmits<{ follow: [] }>()

const chat = useOpenChat()
const chatLabel = computed(() => (chat.busy.value ? '正在打开' : '发私信'))
</script>

<template>
  <div class="up-actions">
    <template v-if="mySelf">
      <NuxtLink class="up-btn up-btn--primary" to="/settings/profile?from=user">
        <AppIcon name="edit" :size="16" />
        <span>编辑资料</span>
      </NuxtLink>
      <NuxtLink class="up-btn" to="/me">
        <AppIcon name="grid" :size="16" />
        <span>个人中心</span>
      </NuxtLink>
    </template>
    <template v-else>
      <DawnFollowButton
        class="up-btn up-btn--primary"
        :followed="followed"
        :busy="busy"
        @click="emit('follow')"
      />
      <button class="up-btn" type="button" :disabled="chat.busy.value" @click="chat.open(peerUid, peerName)">
        <AppIcon name="message" :size="16" />
        <span>{{ chatLabel }}</span>
      </button>
      <NuxtLink class="up-btn up-btn--icon" :to="reportTo" title="举报这个用户" aria-label="举报这个用户">
        <AppIcon name="flag" :size="16" />
      </NuxtLink>
    </template>
  </div>
</template>
