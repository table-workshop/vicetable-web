<script setup lang="ts">
import { formatNumber, levelOf } from '~/utils/formatApp'

const props = defineProps<{
  name: string
  initial: string
  avatar: string
  cover: string
  intro: string
  uid: number
  vipOn: boolean
  verified: boolean
  verifiedName: string
  realName: boolean
  customize: string
  groupLabel: string
  gender: string
  local: string
  experience: number
  fanNum: number
  followNum: number
  likeNum: number
}>()

const emit = defineEmits<{ copy: []; copyName: [] }>()

const broken = ref(false)
watch(() => props.avatar, () => { broken.value = false })

/** 头像是页面首图：不懒加载，失败退回首字母 */
const face = computed(() => (broken.value ? '' : props.avatar || ''))
const level = computed(() => levelOf(props.experience))
/** App `userinfo.vue` 的粉丝/关注数字都能点进列表（获赞不能） */
const stats = computed(() => [
  { key: 'fan', label: '粉丝', value: formatNumber(props.fanNum), to: `/me/fans?uid=${props.uid}` },
  { key: 'follow', label: '关注', value: formatNumber(props.followNum), to: `/me/follows?uid=${props.uid}` },
  { key: 'like', label: '获赞', value: formatNumber(props.likeNum), to: '' }
])
const facts = computed(() => [props.groupLabel, props.gender, props.local].filter(Boolean))
</script>

<template>
  <section class="us-cover" :class="{ 'is-vip': vipOn }">
    <div class="us-cover__banner" aria-hidden="true">
      <img v-if="cover" :src="cover" alt="" fetchpriority="high" decoding="async" />
    </div>

    <div class="us-cover__id">
      <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 用户</p>

      <div class="us-face">
        <img v-if="face" :src="face" :alt="name + ' 的头像'" width="160" height="160" fetchpriority="high" decoding="async" @error="broken = true" />
        <span v-else class="us-face__initial">{{ initial }}</span>
        <span v-if="verified" class="us-face__badge" :title="verifiedName || '已认证'">✓</span>
      </div>

      <h1 class="us-name">
        <button class="us-name__btn" type="button" :title="`复制昵称 ${name}`" @click="emit('copyName')">{{ name }}</button>
        <span v-if="vipOn" class="us-name__vip">VIP</span>
      </h1>

      <p class="us-meta">
        <span class="us-meta__uid">UID: {{ uid }}</span>
        <button class="us-copy" type="button" @click="emit('copy')">复制</button>
        <span v-for="f in facts" :key="f" class="us-meta__tag">{{ f }}</span>
      </p>

      <p v-if="intro" class="us-intro">{{ intro }}</p>

      <p class="us-chips">
        <span v-if="vipOn" class="us-chip us-chip--vip">VIP 会员</span>
        <span class="us-chip">Lv.{{ level }}</span>
        <span v-if="realName" class="us-chip us-chip--ok">已实名</span>
        <span v-if="customize" class="us-chip">{{ customize }}</span>
      </p>

      <ul class="us-stats">
        <li v-for="s in stats" :key="s.key">
          <NuxtLink v-if="s.to" :to="s.to">
            <b>{{ s.value }}</b>
            <span>{{ s.label }}</span>
          </NuxtLink>
          <span v-else>
            <b>{{ s.value }}</b>
            <span>{{ s.label }}</span>
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>
