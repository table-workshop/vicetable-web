<script setup lang="ts">
import type { UserTab } from '~/composables/useUserSpace'
import { copyText } from '~/utils/clipboard'

const props = defineProps<{
  uid: number
  joined: string
  lastActive?: string
  groupLabel: string
  local: string
  gender: string
  realName: boolean
  customize: string
  postTotal: number
  spaceTotal: number
  active: UserTab
  mySelf: boolean
  reportTo: string
}>()
const emit = defineEmits<{ tab: [key: UserTab] }>()

const feedback = useFeedback()
const genderLabel = computed(() => (props.gender === 'man' ? '男' : props.gender === 'woman' ? '女' : ''))
const facts = computed(() => [
  { label: 'UID', value: String(props.uid) },
  { label: props.joined ? '加入' : '最近活跃', value: props.joined || props.lastActive || '—' },
  { label: '身份', value: props.groupLabel || '社区成员' },
  { label: '地区', value: props.local || '—' },
  { label: '性别', value: genderLabel.value || '—' },
  { label: '认证', value: props.realName ? '已实名' : '未实名' }
].filter(f => f.value !== '—' || f.label === 'UID' || f.label === '认证'))

async function copyHome() {
  const ok = await copyText(window.location.href)
  feedback.note.value = ok ? '主页链接已复制' : '复制没成功，手动复制地址栏'
}
</script>

<template>
  <aside class="up-rail">
    <section class="up-card up-card--facts">
      <div class="up-card__head">
        <span class="up-card__ico"><AppIcon name="user" :size="15" /></span>
        <h2>社区档案</h2>
      </div>
      <dl class="up-facts">
        <div v-for="f in facts" :key="f.label">
          <dt>{{ f.label }}</dt>
          <dd>{{ f.value }}</dd>
        </div>
      </dl>
      <p v-if="customize" class="up-card__custom">{{ customize }}</p>
    </section>

    <section class="up-card up-card--content">
      <div class="up-card__head">
        <span class="up-card__ico"><AppIcon name="grid" :size="15" /></span>
        <h2>内容概览</h2>
      </div>
      <button class="up-count" :class="{ 'is-on': active === 'post' }" type="button" @click="emit('tab', 'post')">
        <span>帖子</span>
        <b>{{ postTotal }}</b>
        <AppIcon name="chevron" :size="14" />
      </button>
      <button class="up-count" :class="{ 'is-on': active === 'space' }" type="button" @click="emit('tab', 'space')">
        <span>动态</span>
        <b>{{ spaceTotal }}</b>
        <AppIcon name="chevron" :size="14" />
      </button>
    </section>

    <section class="up-card up-card--links">
      <div class="up-card__head">
        <span class="up-card__ico"><AppIcon name="link" :size="15" /></span>
        <h2>快捷入口</h2>
      </div>
      <button class="up-link" type="button" @click="copyHome">
        <AppIcon name="link" :size="15" />
        <span>复制主页链接</span>
      </button>
      <NuxtLink v-if="mySelf" class="up-link" to="/settings/security?from=user">
        <AppIcon name="shield" :size="15" />
        <span>账号与安全</span>
        <AppIcon name="chevron" :size="14" />
      </NuxtLink>
      <NuxtLink v-if="mySelf" class="up-link" to="/me/shop">
        <AppIcon name="bag" :size="15" />
        <span>我的店铺</span>
        <AppIcon name="chevron" :size="14" />
      </NuxtLink>
      <NuxtLink v-else class="up-link" :to="reportTo">
        <AppIcon name="flag" :size="15" />
        <span>举报这个用户</span>
        <AppIcon name="chevron" :size="14" />
      </NuxtLink>
    </section>
  </aside>
</template>
