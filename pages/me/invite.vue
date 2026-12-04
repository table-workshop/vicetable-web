<template>
  <MeSubpage
    title="我的邀请"
    lead="把邀请码分享给朋友，对方填写后，你们都能获得社区奖励。"
    icon="gift"
    tone="violet"
    active="invite"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的邀请' }]"
    :stats="stats"
  >
    <template #actions>
      <button v-if="enabled && code" class="mp-btn mp-btn--quiet" type="button" @click="copyCode">
        <AppIcon name="link" :size="16" />
        复制邀请码
      </button>
    </template>

    <MeSkeleton v-if="!loaded" :rows="3" />

    <MeEmpty
      v-else-if="!enabled"
      icon="lock"
      title="邀请功能未开启"
      :lead="note || '站点暂时没有开放邀请，稍后再来看看。'"
    />

    <template v-else>
      <div class="mp-invite-top">
        <section class="mp-code">
          <span class="mp-code__icon" aria-hidden="true"><AppIcon name="gift" :size="20" /></span>
          <p class="mp-code__label">我的邀请码</p>
          <p class="mp-code__value">{{ code || '—' }}</p>
          <div class="mp-code__foot">
            <button v-if="code" class="mp-btn mp-btn--quiet mp-btn--sm" type="button" @click="copyCode">
              <AppIcon name="link" :size="14" />
              复制
            </button>
            <span v-if="statsText">{{ statsText }}</span>
          </div>
          <p v-if="inviteLimitTip" class="mp-code__hint">{{ inviteLimitTip }}</p>
        </section>

        <section class="mp-panel mp-fill">
          <div class="mp-panel__head">
            <div>
              <h2>填写邀请码</h2>
              <p>{{ canFill ? (fillMode === 'auto' ? '填写后奖励自动到账' : '填写后可以领取奖励') : '你已经填写过邀请码' }}</p>
            </div>
            <span class="mp-status" :class="fillDone ? 'is-ok' : 'is-wait'">{{ fillDone ? '已填写' : '待填写' }}</span>
          </div>

          <form v-if="canFill" class="mp-fill__form" @submit.prevent="onSubmit">
            <input
              v-model="fillCode"
              class="mp-input"
              type="text"
              placeholder="输入对方的邀请码"
              maxlength="32"
              autocomplete="off"
              aria-label="他人邀请码"
            />
            <button class="mp-btn mp-btn--primary" type="submit" :disabled="busyFill">
              {{ busyFill ? '提交中' : '提交' }}
            </button>
          </form>

          <p v-if="fillTip" class="mp-fill__tip">{{ fillTip }}</p>
          <ul v-if="fillChips.length" class="mp-chips">
            <li v-for="(chip, i) in fillChips" :key="'fc' + i" class="mp-chip">{{ chip }}</li>
          </ul>

          <div v-if="fillClaimable" class="mp-fill__claim">
            <span>填写奖励已可领取</span>
            <button class="mp-btn mp-btn--primary mp-btn--sm" type="button" :disabled="busyClaim" @click="claimFill">
              {{ busyClaim ? '领取中' : '领取奖励' }}
            </button>
          </div>
          <p v-else-if="fillDone" class="mp-fill__done">邀请码已绑定，奖励会按任务规则发放。</p>
        </section>
      </div>

      <section v-if="showBenefits" class="mp-panel">
        <div class="mp-panel__head">
          <div>
            <h2>邀请权益</h2>
            <p>{{ benefitsIntro || '邀请成功后可以获得的社区权益' }}</p>
          </div>
          <span class="mp-panel__meta">{{ benefitItems.length }} 项</span>
        </div>

        <ul v-if="benefitItems.length" class="mp-benefits">
          <li v-for="(item, i) in benefitItems" :key="item.key || 'b' + i" class="mp-benefit">
            <span class="mp-benefit__icon"><AppIcon name="gift" :size="18" /></span>
            <div>
              <p class="mp-benefit__title">{{ item.title }}</p>
              <p v-if="item.desc" class="mp-benefit__desc">{{ benefitText(item.desc) }}</p>
              <button v-if="isActivityBenefit(item)" class="mp-textbtn" type="button" @click="openActivity(item)">
                查看计入任务 <AppIcon name="chevron" :size="12" />
              </button>
            </div>
          </li>
        </ul>
        <p v-else class="mp-note">暂无额外权益说明。</p>
      </section>

      <section class="mp-panel mp-panel--flush">
        <div class="mp-panel__head mp-panel__head--pad">
          <div>
            <h2>我邀请的用户</h2>
            <p>对方通过你的邀请码注册或填写后会显示在这里。</p>
          </div>
          <span class="mp-panel__meta">{{ count >= 0 ? `共 ${count} 人` : '实时统计' }}</span>
        </div>

        <div v-if="loading && !listLoaded" class="mp-panel__pad"><MeSkeleton :rows="3" /></div>

        <MeEmpty
          v-else-if="!items.length"
          icon="user"
          title="还没有邀请记录"
          lead="把邀请码发给朋友，对方注册或填写后就会出现在这里。"
        />

        <ul v-else class="mp-user-list">
          <li v-for="row in items" :key="row.user.uid" class="mp-user-item">
            <UserRow :user="row.user" :meta="row.at" />
          </li>
        </ul>

        <div v-if="items.length && !done" class="mp-more-wrap">
          <button class="mp-more" type="button" :disabled="loading" @click="more">
            {{ loading ? '正在加载' : '加载更多' }}
          </button>
        </div>
      </section>

      <p v-if="note" class="mp-note">{{ note }}</p>
    </template>

    <div v-if="activityOpen" class="mp-modal-mask" @click.self="activityOpen = false">
      <div class="mp-modal" role="dialog" aria-modal="true" aria-label="计入的任务">
        <h2>计入的任务</h2>
        <p>以下任务被邀请人完成后，邀请人可获得奖励。</p>
        <ul v-if="activityNames.length" class="mp-modal__list">
          <li v-for="(name, i) in activityNames" :key="'an' + i">{{ name }}</li>
        </ul>
        <p v-else class="mp-note">暂未配置计入任务。</p>
        <button class="mp-btn mp-btn--primary" type="button" @click="activityOpen = false">知道了</button>
      </div>
    </div>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="info" :size="18" /></span>
        <h2>邀请规则</h2>
        <p>{{ inviteLimitTip || '邀请人数以站点当前配置为准，成功邀请后会记录在列表中。' }}</p>
        <NuxtLink class="mp-textlink" to="/me/task">查看任务 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="wallet" :size="18" /></span>
        <h2>奖励去哪里</h2>
        <p>邀请奖励会发放到账户资产，可在钱包明细里查看。</p>
        <NuxtLink class="mp-textlink" to="/me/wallet">打开钱包 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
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

const stats = computed(() => [
  { label: '已邀请', value: count.value >= 0 ? count.value : '—', unit: count.value >= 0 ? '人' : '' },
  { label: '邀请码', value: code.value || '—' },
  { label: '填码状态', value: fillDone.value ? '已填写' : '待填写' },
])

useHead({ title: '我的邀请 · ViceTable' })
</script>
