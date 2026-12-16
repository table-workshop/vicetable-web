<template>
  <Transition name="rs-fade">
    <div
      v-if="visible"
      class="route-skeleton"
      :data-variant="variant"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span class="visually-hidden">页面加载中</span>
      <div class="route-skeleton__inner container" aria-hidden="true">
        <component :is="view" :variant="variant" />
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import AccountSkeleton from '~/components/route-skeleton/AccountSkeleton.vue'
import AuthSkeleton from '~/components/route-skeleton/AuthSkeleton.vue'
import CommerceSkeleton from '~/components/route-skeleton/CommerceSkeleton.vue'
import CommunitySkeleton from '~/components/route-skeleton/CommunitySkeleton.vue'
import ComposingSkeleton from '~/components/route-skeleton/ComposingSkeleton.vue'
import DiscoverySkeleton from '~/components/route-skeleton/DiscoverySkeleton.vue'
import MessagesSkeleton from '~/components/route-skeleton/MessagesSkeleton.vue'
import SettingsSkeleton from '~/components/route-skeleton/SettingsSkeleton.vue'

const { visible, variant } = useRouteSkeleton()

/** 每个页面域只声明自己的骨架形状；未单独列出的动态页面共用表单轮廓。 */
const views: Record<string, Component> = {
  home: DiscoverySkeleton,
  sections: DiscoverySkeleton,
  section: DiscoverySkeleton,
  search: DiscoverySkeleton,
  rank: DiscoverySkeleton,
  post: CommunitySkeleton,
  space: CommunitySkeleton,
  feed: CommunitySkeleton,
  follow: CommunitySkeleton,
  people: CommunitySkeleton,
  profile: CommunitySkeleton,
  shop: CommerceSkeleton,
  product: CommerceSkeleton,
  order: CommerceSkeleton,
  orders: CommerceSkeleton,
  'me-orders': CommerceSkeleton,
  sellorders: CommerceSkeleton,
  'shop-mine': CommerceSkeleton,
  me: AccountSkeleton,
  'me-list': AccountSkeleton,
  wallet: AccountSkeleton,
  task: AccountSkeleton,
  signin: AccountSkeleton,
  invite: AccountSkeleton,
  vip: AccountSkeleton,
  verify: AccountSkeleton,
  messages: MessagesSkeleton,
  groups: MessagesSkeleton,
  system: MessagesSkeleton,
  chat: MessagesSkeleton,
  'chat-info': MessagesSkeleton,
  settings: SettingsSkeleton,
  'settings-list': SettingsSkeleton,
  'settings-form': SettingsSkeleton,
  legal: SettingsSkeleton,
  editor: ComposingSkeleton,
  report: ComposingSkeleton,
  auth: AuthSkeleton
}

const view = computed(() => views[variant.value] ?? AuthSkeleton)
</script>
