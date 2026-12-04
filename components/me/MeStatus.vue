<template>
  <section class="mc-panel mc-file">
    <header class="mc-panel__head">
      <div>
        <p class="mc-panel__eyebrow">ACCOUNT FILE</p>
        <h2 class="mc-panel__title">账户档案</h2>
      </div>
      <span class="mc-file__signal" aria-hidden="true" />
    </header>

    <dl class="mc-file__list">
      <div class="mc-file__row">
        <dt>账号编号</dt>
        <dd>UID {{ String(uid).padStart(4, '0') }}</dd>
      </div>
      <div class="mc-file__row">
        <dt>加入时间</dt>
        <dd>{{ memberSince || '—' }}</dd>
      </div>
      <div class="mc-file__row">
        <dt>会员状态</dt>
        <dd :class="{ 'is-on': isVip }">{{ isVip ? 'VIP 会员' : '普通用户' }}</dd>
      </div>
      <div class="mc-file__row">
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
