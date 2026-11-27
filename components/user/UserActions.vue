<script setup lang="ts">
const props = defineProps<{
  mySelf: boolean
  followed: boolean
  busy: boolean
  peerUid: number
  peerName: string
}>()

const emit = defineEmits<{ follow: [] }>()

const chat = useOpenChat()
const chatLabel = computed(() => (chat.busy.value ? '开中' : '发私信'))

const followLabel = computed(() => {
  if (props.busy) return '处理中'
  return props.followed ? '已关注' : '关注'
})
const followHint = computed(() => (props.followed ? '已经关注了，再点一下取消。' : '新帖会进你的首页关注流。'))
</script>

<template>
  <section class="us-acts">
    <h2 class="us-h">和 TA 互动</h2>

    <div class="us-act-grid">
      <template v-if="mySelf">
        <NuxtLink class="us-act" to="/settings/profile">
          <p class="us-act__label">编辑资料</p>
          <p class="us-act__hint">头像、昵称、介绍都在编辑页改。</p>
        </NuxtLink>
        <NuxtLink class="us-act" to="/me">
          <p class="us-act__label">去「我的」</p>
          <p class="us-act__hint">签到、金币、订单这些都在个人中心。</p>
        </NuxtLink>
        <div class="us-act">
          <p class="us-act__label">账号安全</p>
          <p class="us-act__hint">改密码、设备管理要先有安全页，现在还没做。</p>
          <span class="us-act__soon">待开放</span>
        </div>
      </template>
      <template v-else>
        <div class="us-act">
          <p class="us-act__label">关注 TA</p>
          <p class="us-act__hint">{{ followHint }}</p>
          <button class="pill pill--fill nowrap" type="button" :disabled="busy" @click="emit('follow')">
            {{ followLabel }}
          </button>
        </div>
        <div class="us-act">
          <p class="us-act__label">私信</p>
          <p class="us-act__hint">{{ chat.note.value || '聊两句，只有你们两个人看得到。' }}</p>
          <button class="pill pill--quiet nowrap" type="button" :disabled="chat.busy.value" @click="chat.open(peerUid, peerName)">
            {{ chatLabel }}
          </button>
        </div>
        <NuxtLink class="us-act" :to="`/report?from=${encodeURIComponent(`/user/${peerUid}`)}`">
          <p class="us-act__label">举报</p>
          <p class="us-act__hint">走私聊管理员：选管理员、写清原因即可。</p>
        </NuxtLink>
      </template>
    </div>
  </section>
</template>
