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
  /** 来源页传入的完整链路；不传时按直接打开处理。 */
  crumbs?: { label: string; to?: string }[]
}>()

const emit = defineEmits<{ copy: []; copyName: [] }>()

const trail = computed(() => (
  props.crumbs?.length
    ? props.crumbs
    : [{ label: '首页', to: '/' }, { label: '用户' }, { label: props.name }]
))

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
const facts = computed(() => [props.groupLabel, props.local].filter(Boolean))
const genderIcon = computed(() => (props.gender === 'man' || props.gender === 'woman' ? props.gender : ''))
</script>

<template>
  <section class="us-cover" :class="{ 'is-vip': vipOn }">
    <div class="us-cover__banner" aria-hidden="true">
      <img v-if="cover" :src="cover" alt="" fetchpriority="high" decoding="async" />
    </div>

    <div class="us-cover__id">
      <PageCrumb :items="trail" />

      <div class="us-face">
        <img v-if="face" :src="face" :alt="name + ' 的头像'" width="160" height="160" fetchpriority="high" decoding="async" @error="broken = true" />
        <span v-else class="us-face__initial">{{ initial }}</span>
        <UserVerifyBadge v-if="verified" :verified-name="verifiedName" />
      </div>

      <div class="us-cover__lower">
        <div class="us-cover__bio">
          <h1 class="us-name">
            <button class="us-name__btn" type="button" :title="`复制昵称 ${name}`" @click="emit('copyName')">{{ name }}</button>
            <img
              v-if="genderIcon"
              class="us-name__gender"
              :src="`/app/badges/${genderIcon}.png`"
              :alt="genderIcon === 'man' ? '男' : '女'"
              width="24"
              height="24"
            />
            <UserBadges :level="level" :vip="vipOn" />
          </h1>

          <p class="us-meta">
            <span class="us-meta__uid">UID: {{ uid }}</span>
            <button class="us-copy" type="button" @click="emit('copy')">复制</button>
            <span v-for="f in facts" :key="f" class="us-meta__tag">{{ f }}</span>
          </p>

          <p v-if="intro" class="us-intro">{{ intro }}</p>

          <p v-if="realName || customize" class="us-chips">
            <span v-if="realName" class="us-chip us-chip--ok">已实名</span>
            <span v-if="customize" class="us-chip">{{ customize }}</span>
          </p>
        </div>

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
    </div>
  </section>
</template>
