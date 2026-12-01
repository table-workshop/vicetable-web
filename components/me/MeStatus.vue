<template>
  <section class="me-card me-panel me-status">
    <header class="me-panel__head">
      <div>
        <p class="me-kicker">ACCOUNT STATUS</p>
        <h2 class="me-panel__title">账号状态</h2>
      </div>
      <span class="me-status__signal" aria-hidden="true" />
    </header>

    <dl class="me-status__list">
      <div class="me-status__row">
        <dt>账号 ID</dt>
        <dd>VT-{{ String(uid).padStart(4, '0') }}</dd>
      </div>
      <div class="me-status__row">
        <dt>加入时间</dt>
        <dd>{{ memberSince || '—' }}</dd>
      </div>
      <div class="me-status__row">
        <dt>会员状态</dt>
        <dd :class="{ 'is-on': isVip }">{{ isVip ? 'VIP 会员' : '普通用户' }}</dd>
      </div>
      <div class="me-status__row">
        <dt>身份认证</dt>
        <dd :class="{ 'is-on': verified }">{{ verified ? (verifiedName || '蓝V') + '认证' : '未认证' }}</dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  uid: number
  memberSince: string
  isVip: boolean
  verified?: boolean
  verifiedName?: string
}>()
</script>
