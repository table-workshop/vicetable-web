<template>
  <MeSubpage
    title="每日任务"
    lead="完成任务获得经验和社区资产，可领取的奖励会优先排在前面。"
    icon="trophy"
    tone="gold"
    active="task"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '每日任务' }]"
    :stats="stats"
  >
    <template #actions>
      <NuxtLink class="mp-btn mp-btn--quiet" to="/me/signin">
        <AppIcon name="clock" :size="16" />
        去签到
      </NuxtLink>
      <NuxtLink class="mp-btn mp-btn--quiet" to="/me/wallet">
        <AppIcon name="wallet" :size="16" />
        钱包
      </NuxtLink>
    </template>

    <section class="mp-level-card">
      <div class="mp-level-card__top">
        <UserLevelBadge :level="level" />
        <span class="mp-level-card__exp">{{ experience }} 经验</span>
      </div>
      <div class="mp-level-card__bar" role="progressbar" :aria-valuenow="levelInfo.percent" aria-valuemin="0" aria-valuemax="100">
        <span :style="{ width: levelInfo.percent + '%' }" />
      </div>
      <p class="mp-level-card__tip">{{ levelInfo.maxed ? '已经满级，继续积累经验吧' : `距下一级还差 ${levelInfo.remain} 经验` }}</p>
    </section>

    <MeSkeleton v-if="loading && !loaded" :rows="4" />

    <MeEmpty
      v-else-if="loaded && !rows.length"
      icon="trophy"
      title="暂时没有开启的任务"
      :lead="note || '任务正在准备中，稍后再来看看。'"
    />

    <template v-else>
      <section v-for="group in rows" :key="group.group" class="mp-task-group">
        <div class="mp-task-group__head">
          <h2>{{ group.title }}</h2>
          <span>{{ group.tasks.length }} 项</span>
        </div>

        <ul class="mp-task-list">
          <li
            v-for="row in group.tasks"
            :key="row.task.taskKey"
            class="mp-task"
            :class="{ 'is-claimable': row.button.kind === 'claim' }"
          >
            <div class="mp-task__top">
              <div class="mp-task__body">
                <p class="mp-task__name">{{ row.task.title }}</p>
                <p v-if="row.task.description" class="mp-task__desc">{{ row.task.description }}</p>
                <p v-if="row.chips.length" class="mp-chips">
                  <span v-for="chip in row.chips" :key="chip" class="mp-chip">{{ chip }}</span>
                </p>
                <p v-if="row.line" class="mp-task__progress">{{ row.line }}</p>
              </div>

              <button
                class="mp-btn mp-task__btn"
                :class="row.button.kind === 'claim' ? 'mp-btn--primary' : 'mp-btn--quiet'"
                type="button"
                :disabled="row.button.kind === 'off' || busyKey === row.task.taskKey"
                :title="row.button.hint || undefined"
                @click="act(row.task, row.button)"
              >
                {{ busyKey === row.task.taskKey ? '领取中' : row.button.label }}
              </button>
            </div>

            <div v-if="showBar(row.task)" class="mp-task__bar">
              <div class="mp-task__bar-inner" :style="{ width: progressPercent(row.task) + '%' }" />
            </div>
          </li>
        </ul>
      </section>

      <p v-if="note && rows.length" class="mp-note">{{ note }}</p>
    </template>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="info" :size="18" /></span>
        <h2>任务怎么算</h2>
        <p>进度达成后按任务类型自动到账或手动领取；可领取的任务会置顶显示。</p>
        <NuxtLink class="mp-textlink" to="/me/signin">查看签到奖励 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="gift" :size="18" /></span>
        <h2>邀请好友</h2>
        <p>邀请任务会统计成功邀请的人数，完成后同样可以领取奖励。</p>
        <NuxtLink class="mp-textlink" to="/me/invite">打开邀请页 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import type { StarTask } from '~/types/starpro'
import { levelProgress } from '~/utils/formatApp'
import {
  isInviteTask,
  isInviteUnlimited,
  progressPercent,
  progressText,
  rewardChips,
  taskButton,
  type TaskButton,
  useDailyTasks
} from '~/composables/useDailyTasks'

definePageMeta({ middleware: 'auth' })

const { groups, loading, loaded, note, busyKey, inviteFilled, assetsName, experience, level, load, claim } = useDailyTasks()

await load()

interface TaskRow {
  task: StarTask
  button: TaskButton
  chips: string[]
  line: string
}

const rows = computed(() =>
  groups.value.map((group) => ({
    group: group.group,
    title: group.title || group.group,
    tasks: (group.tasks || []).map<TaskRow>((task) => ({
      task,
      button: taskButton(task, inviteFilled.value),
      chips: rewardChips(task, assetsName.value),
      line: progressLine(task)
    }))
  }))
)

const levelInfo = computed(() => levelProgress(experience.value))
const claimable = computed(() => rows.value.reduce(
  (sum, group) => sum + group.tasks.filter((row) => row.button.kind === 'claim').length,
  0
))

const stats = computed(() => [
  { label: '经验', value: experience.value },
  { label: '等级', value: level.value },
  { label: '可领取', value: claimable.value, unit: '项' },
])

function progressLine(task: StarTask): string {
  if (isInviteUnlimited(task)) return `已邀请 ${Number(task.progress) || 0} · 不限`
  if (isInviteTask(task) && Number(task.max) > 0) return `已邀请 ${Number(task.progress) || 0}/${Number(task.max)}`
  return Number(task.max) > 0 ? progressText(task) : ''
}

function showBar(task: StarTask): boolean {
  return Number(task.max) > 1 && !isInviteUnlimited(task)
}

async function act(task: StarTask, button: TaskButton) {
  if (button.kind === 'claim') {
    await claim(task)
    return
  }
  if (button.kind !== 'jump' || !button.to) return
  if (/^https?:\/\//i.test(button.to)) {
    window.open(button.to, '_blank', 'noopener')
    return
  }
  await navigateTo(button.to)
}

useHead({ title: '每日任务 · ViceTable' })
</script>
