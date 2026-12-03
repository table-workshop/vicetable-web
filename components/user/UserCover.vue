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
  joined?: string
  lastActive?: string
}>()

const emit = defineEmits<{ copy: []; copyName: [] }>()

const broken = ref(false)
const coverBroken = ref(false)
watch(() => props.avatar, () => { broken.value = false })
watch(() => props.cover, () => { coverBroken.value = false })

/** 头像是页面首图：不懒加载，失败退回首字母 */
const face = computed(() => (broken.value ? '' : props.avatar || ''))
const level = computed(() => levelOf(props.experience))
const stats = computed(() => [
  { key: 'fan', label: '粉丝', value: formatNumber(props.fanNum), to: `/me/fans?uid=${props.uid}` },
  { key: 'follow', label: '关注', value: formatNumber(props.followNum), to: `/me/follows?uid=${props.uid}` },
  { key: 'like', label: '获赞', value: formatNumber(props.likeNum), to: '' }
])
const facts = computed(() => [props.groupLabel, props.local].filter(Boolean))
const genderIcon = computed(() => (props.gender === 'man' || props.gender === 'woman' ? props.gender : ''))
</script>

<template>
  <section class="up-hero" :class="{ 'is-vip': vipOn }">
    <div class="up-hero__banner" :class="{ 'is-empty': !cover || coverBroken }" aria-hidden="true">
      <img v-if="cover && !coverBroken" :src="cover" alt="" fetchpriority="high" decoding="async" @error="coverBroken = true" />
      <span class="up-hero__grain" />
    </div>

    <div class="up-hero__body">
      <div class="up-hero__face">
        <img
          v-if="face"
          :src="face"
          :alt="name + ' 的头像'"
          width="176"
          height="176"
          fetchpriority="high"
          decoding="async"
          @error="broken = true"
        />
        <span v-else class="up-hero__initial">{{ initial }}</span>
        <UserVerifyBadge v-if="verified" :verified-name="verifiedName" />
      </div>

      <div class="up-hero__identity">
        <p class="up-hero__eyebrow">PROFILE</p>
        <h1 class="up-hero__name">
          <button class="up-hero__namebtn" type="button" :title="`复制昵称 ${name}`" @click="emit('copyName')">{{ name }}</button>
          <img
            v-if="genderIcon"
            class="up-hero__gender"
            :src="`/app/badges/${genderIcon}.png`"
            :alt="genderIcon === 'man' ? '男' : '女'"
            width="24"
            height="24"
          />
          <UserBadges :level="level" :vip="vipOn" />
        </h1>

        <p class="up-hero__meta">
          <span class="up-hero__uid">UID: {{ uid }}</span>
          <button class="up-hero__copy" type="button" @click="emit('copy')">复制</button>
          <span v-for="f in facts" :key="f" class="up-hero__tag">{{ f }}</span>
          <span v-if="joined" class="up-hero__tag">加入于 {{ joined }}</span>
          <span v-else-if="lastActive" class="up-hero__tag">最近活跃 {{ lastActive }}</span>
        </p>

        <p class="up-hero__intro">{{ intro }}</p>

        <p v-if="realName || customize" class="up-hero__chips">
          <span v-if="realName" class="up-hero__chip up-hero__chip--ok">已实名</span>
          <span v-if="customize" class="up-hero__chip">{{ customize }}</span>
        </p>
      </div>

      <div class="up-hero__actions">
        <slot name="actions" />
      </div>
    </div>

    <ul class="up-hero__stats">
      <li v-for="s in stats" :key="s.key">
        <NuxtLink v-if="s.to" :to="s.to">
          <b>{{ s.value }}</b>
          <span>{{ s.label }}</span>
        </NuxtLink>
        <span v-else class="up-hero__stat">
          <b>{{ s.value }}</b>
          <span>{{ s.label }}</span>
        </span>
      </li>
    </ul>
  </section>
</template>
