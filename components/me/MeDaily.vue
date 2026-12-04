<template>
  <section class="mc-daily">
    <header class="mc-daily__head">
      <div>
        <p class="mc-daily__eyebrow">DAILY CHECK-IN</p>
        <h2 class="mc-daily__title">今日状态</h2>
      </div>
      <span class="mc-daily__badge" :class="{ 'is-on': signedToday }">{{ label }}</span>
    </header>

    <div class="mc-daily__body">
      <p class="mc-daily__streak">
        <strong>{{ signDays }}</strong><span>天</span>
      </p>
      <div class="mc-daily__copy">
        <b>连续签到</b>
        <p>{{ note }}</p>
      </div>
    </div>

    <div class="mc-daily__dots" aria-hidden="true">
      <i v-for="i in 7" :key="i" :class="{ 'is-on': i <= Math.min(signDays, 7) }" />
    </div>

    <div class="mc-daily__acts">
      <NuxtLink class="mc-daily__primary" to="/me/signin">
        {{ signedToday ? '查看签到' : signinOn ? '去签到' : '签到中心' }}
        <AppIcon name="chevron" :size="13" />
      </NuxtLink>
      <NuxtLink class="mc-daily__link" to="/me/task">
        每日任务<AppIcon name="chevron" :size="12" />
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  label: string
  note: string
  signinOn: boolean
  signedToday: boolean
  signDays: number
}>()
</script>
