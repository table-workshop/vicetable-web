<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '任务中心' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">任务中心</h1>
      <div class="tk-nav">
        <NuxtLink class="mlist__act" to="/me/signin">签到</NuxtLink>
        <NuxtLink class="mlist__act" to="/me/wallet">钱包</NuxtLink>
      </div>
    </header>

    <section class="tk-summary">
      <div class="tk-summary__item">
        <span class="tk-summary__num">{{ experience }}</span>
        <span class="tk-summary__label">经验</span>
      </div>
      <div class="tk-summary__item">
        <UserLevelBadge class="tk-summary__lv" :level="level" />
        <span class="tk-summary__label">等级</span>
      </div>
    </section>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="loaded && !rows.length" class="mlist__state">{{ note || '暂无开启的任务' }}</p>

    <section v-for="group in rows" :key="group.group" class="tk-group">
      <h2 class="tk-group__title">{{ group.title }}</h2>
      <ul class="tk-list">
        <li
          v-for="row in group.tasks"
          :key="row.task.taskKey"
          class="tk-task"
          :class="{ 'tk-task--claimable': row.button.kind === 'claim' }"
        >
          <div class="tk-task__main">
            <div class="tk-task__body">
              <p class="tk-task__name">{{ row.task.title }}</p>
              <p v-if="row.task.description" class="tk-task__desc">{{ row.task.description }}</p>
              <p v-if="row.chips.length" class="chips">
                <span v-for="chip in row.chips" :key="chip" class="chip">{{ chip }}</span>
              </p>
              <p v-if="row.line" class="tk-task__progress">{{ row.line }}</p>
            </div>
            <button
              class="pill tk-task__btn nowrap"
              :class="row.button.kind === 'claim' ? 'pill--fill' : row.button.kind === 'off' ? 'pill--quiet' : ''"
              type="button"
              :disabled="row.button.kind === 'off' || busyKey === row.task.taskKey"
              :title="row.button.hint || undefined"
              @click="act(row.task, row.button)"
            >
              {{ busyKey === row.task.taskKey ? '领取中' : row.button.label }}
            </button>
          </div>

          <div v-if="showBar(row.task)" class="tk-bar">
            <div class="tk-bar__inner" :style="{ width: progressPercent(row.task) + '%' }" />
          </div>
        </li>
      </ul>
    </section>

    <p v-if="note && rows.length" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 任务中心 —— 照 App `pages/user/task.vue`：
 * 顶部经验/等级摘要、可领任务置顶「待领取」、奖励 chips、进度条，按钮文案走 `btnText`。
 * 签到与钱包是 App 导航栏的两个入口；网页的签到按钮在「我的」卡片上，钱包有独立页。
 */
import type { StarTask } from '~/types/starpro'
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

/** 进度文案：邀请任务用「已邀请」，其余「已完成 N/MAX」（App `task.vue:55-57`） */
function progressLine(task: StarTask): string {
  if (isInviteUnlimited(task)) return `已邀请 ${Number(task.progress) || 0} · 不限`
  if (isInviteTask(task) && Number(task.max) > 0) return `已邀请 ${Number(task.progress) || 0}/${Number(task.max)}`
  return Number(task.max) > 0 ? progressText(task) : ''
}

/** 进度条只在 max > 1 且人数不限的邀请任务之外出现（App `task.vue:67`） */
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

useHead({ title: '任务中心 · ViceTable' })
</script>