<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '邀请' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">邀请</h1>
    </header>

    <p v-if="!loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!enabled" class="mlist__state">{{ note || '邀请功能未开启。' }}</p>
    <template v-else>
      <!-- 主操作：填写他人邀请码（已填过则只显示状态与待领奖励） -->
      <section v-if="canFill || fillDone" class="inv-block">
        <h2 class="inv-block__title">填写邀请码</h2>
        <template v-if="canFill">
          <p class="inv-block__sub">
            {{ fillMode === 'auto' ? '填写他人邀请码，绑定后奖励自动到账' : '填写他人邀请码，绑定后可领取奖励' }}
          </p>
          <form class="inv-fill" @submit.prevent="onSubmit">
            <input
              v-model="fillCode"
              class="inv-fill__input"
              type="text"
              placeholder="输入他人邀请码"
              maxlength="32"
              autocomplete="off"
            />
            <button class="pill pill--fill nowrap" type="submit" :disabled="busyFill">提交</button>
          </form>
          <p v-if="fillTip" class="inv-block__tip">{{ fillTip }}</p>
          <ul v-if="fillChips.length" class="chips">
            <li v-for="(chip, i) in fillChips" :key="'fc' + i" class="chip">{{ chip }}</li>
          </ul>
        </template>
        <p v-else class="inv-filled">你已填写过邀请码</p>
        <div v-if="fillClaimable" class="inv-claim">
          <span class="inv-claim__tip">填写奖励可领取</span>
          <button class="pill pill--fill nowrap" type="button" :disabled="busyClaim" @click="claimFill">领取</button>
        </div>
      </section>

      <!-- 邀请权益：接口没给说明也没给开启项时整块不出现 -->
      <section v-if="showBenefits" class="inv-block">
        <h2 class="inv-block__title">邀请权益</h2>
        <p v-if="benefitsIntro" class="inv-block__sub">{{ benefitsIntro }}</p>
        <ul v-if="benefitItems.length" class="inv-benefits">
          <li v-for="(item, i) in benefitItems" :key="item.key || 'b' + i" class="inv-benefit">
            <p class="inv-benefit__title">{{ item.title }}</p>
            <p v-if="item.desc" class="inv-benefit__desc">{{ benefitText(item.desc) }}</p>
            <button
              v-if="isActivityBenefit(item)"
              class="inv-benefit__more"
              type="button"
              @click="openActivity(item)"
            >
              查看计入任务
            </button>
          </li>
        </ul>
      </section>

      <!-- 主信息：我的邀请码 -->
      <section class="inv-card">
        <p class="inv-card__label">我的邀请码</p>
        <p class="inv-card__code">{{ code || '—' }}</p>
        <button v-if="code" class="pill nowrap" type="button" @click="copyCode">复制</button>
        <p v-if="statsText || inviteLimitTip" class="inv-card__count">
          <span v-if="statsText">{{ statsText }}</span>
          <span v-if="statsText && inviteLimitTip"> · </span>
          <span v-if="inviteLimitTip">{{ inviteLimitTip }}</span>
        </p>
      </section>

      <!-- 列表：我邀请的用户 -->
      <section class="inv-list">
        <div class="inv-list__head">
          <h2 class="inv-list__title">我邀请的用户</h2>
          <span v-if="count >= 0" class="inv-list__count">共 {{ count }} 人</span>
        </div>
        <p v-if="loading && !listLoaded" class="mlist__state">正在取…</p>
        <div v-else-if="!items.length" class="inv-empty">
          <p class="inv-empty__title">暂无邀请用户</p>
          <p class="inv-empty__tip">他人通过你的邀请码注册或填写后将显示在此</p>
        </div>
        <template v-else>
          <ul class="mlist__rows">
            <li v-for="row in items" :key="row.user.uid" class="mlist__row">
              <UserRow :user="row.user" :meta="row.at" />
            </li>
          </ul>
          <button v-if="!done" class="mlist__more nowrap" type="button" :disabled="loading" @click="more">
            {{ loading ? '正在加载' : '加载更多' }}
          </button>
        </template>
      </section>

      <p v-if="note" class="mlist__note">{{ note }}</p>
    </template>

    <div v-if="activityOpen" class="modal" role="dialog" aria-modal="true" aria-label="计入的任务">
      <div class="modal__card">
        <h2 class="modal__title">计入的任务</h2>
        <p class="inv-block__sub">以下任务被邀请人完成后，邀请人可获得奖励</p>
        <ul v-if="activityNames.length" class="inv-tasks">
          <li v-for="(name, i) in activityNames" :key="'an' + i" class="inv-task">{{ name }}</li>
        </ul>
        <p v-else class="inv-block__sub">暂未配置计入任务</p>
        <button class="pill pill--fill nowrap" type="button" @click="activityOpen = false">知道了</button>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
/** 我的邀请。对齐 App `pages/user/invite.vue`：填码、权益、邀请码统计、受邀列表。 */
import type { StarInviteBenefit } from '~/types/starpro'

definePageMeta({ middleware: 'auth' })

const {
  code,
  enabled,
  loaded,
  count,
  note,
  fillMode,
  fillChips,
  fillTip,
  fillClaimable,
  canFill,
  fillDone,
  busyFill,
  busyClaim,
  statsText,
  inviteLimitTip,
  benefitsIntro,
  benefitItems,
  showBenefits,
  benefitText,
  activityTaskNames,
  isActivityBenefit,
  list,
  load,
  copyCode,
  submitFill,
  claimFill
} = useInvite()

const { items, loading, done, loaded: listLoaded, more } = list

const fillCode = ref('')
const activityOpen = ref(false)
const activityNames = ref<string[]>([])

async function onSubmit() {
  if (busyFill.value) return
  const ok = await submitFill(fillCode.value)
  if (ok) fillCode.value = ''
}

function openActivity(item: StarInviteBenefit) {
  activityNames.value = activityTaskNames(item)
  activityOpen.value = true
}

await load()

useHead({ title: '我的邀请 · ViceTable' })
</script>