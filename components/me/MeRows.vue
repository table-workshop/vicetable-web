<template>
  <section class="mc-panel mc-account">
    <header class="mc-panel__head">
      <div>
        <p class="mc-panel__eyebrow">ACCOUNT</p>
        <h2 class="mc-panel__title">账号与安全</h2>
      </div>
      <span class="mc-panel__count">{{ entries.length }} 项</span>
    </header>

    <ul class="mc-account__list">
      <li v-for="entry in entries" :key="entry.key" class="mc-account__item">
        <NuxtLink class="mc-account__link" :to="entry.to">
          <span class="mc-account__icon"><AppIcon :name="entry.icon" :size="16" /></span>
          <span class="mc-account__copy">
            <strong>{{ entry.label }}</strong>
            <small>{{ copyOf(entry.key) }}</small>
          </span>
          <AppIcon class="mc-account__go" name="chevron" :size="14" />
        </NuxtLink>
      </li>
      <li class="mc-account__item">
        <button class="mc-account__link mc-account__link--danger" type="button" :disabled="busy" @click="$emit('logout')">
          <span class="mc-account__icon"><AppIcon name="logout" :size="16" /></span>
          <span class="mc-account__copy">
            <strong>{{ quitLabel }}</strong>
            <small>退出当前设备上的登录</small>
          </span>
          <AppIcon class="mc-account__go" name="chevron" :size="14" />
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { MeEntry } from '~/composables/useMeCenter'

defineProps<{ entries: MeEntry[]; busy: boolean; quitLabel: string }>()

defineEmits<{ logout: [] }>()

const descriptions: Record<string, string> = {
  order: '订单、支付与售后记录',
  profile: '头像、昵称与个人简介',
  identify: '实名信息与身份认证',
  safe: '密码、登录设备与验证',
  settings: '通知、隐私与使用偏好'
}
const copyOf = (key: string) => descriptions[key] || '管理相关设置'
</script>
