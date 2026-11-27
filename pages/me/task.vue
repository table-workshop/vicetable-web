<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">← 我的</NuxtLink>
      <h1 class="mlist__title">每日任务</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="note && !loaded" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !groups.length" class="mlist__state">今天没有可做的任务。</p>

    <section v-for="g in groups" :key="g.group" class="tk-group">
      <h2 class="tk-group__title">{{ g.title }}</h2>
      <ul class="tk-list">
        <li v-for="task in g.tasks" :key="task.taskKey" class="tk-task">
          <div class="tk-task__body">
            <p class="tk-task__name">{{ task.title }}</p>
            <p v-if="task.description" class="tk-task__desc">{{ task.description }}</p>
            <p v-if="task.max || task.progress" class="tk-task__progress">
              进度 {{ task.progress || 0 }}<template v-if="task.max">/{{ task.max }}</template>
            </p>
          </div>
          <button
            class="pill"
            :class="{ 'pill--quiet': !taskClaimable(task) }"
            type="button"
            :disabled="!taskClaimable(task) || busyKey === task.taskKey"
            @click="claim(task)"
          >
            {{ busyKey === task.taskKey ? '领取中' : taskClaimable(task) ? '领取' : '未达成' }}
          </button>
        </li>
      </ul>
    </section>

    <p v-if="note && groups.length" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/** 每日任务。接口与判定照 App `pages/user/task.vue`。 */
definePageMeta({ middleware: 'auth' })

const { groups, loading, loaded, note, busyKey, load, claim } = useDailyTasks()

await load()

useHead({ title: '每日任务 · ViceTable' })
</script>