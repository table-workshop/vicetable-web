<script setup lang="ts">
/** 动态 / 关注流的右侧信息栏。只放稳定入口和阅读提示，不重复 feed 数据。 */
withDefaults(defineProps<{ mode?: 'moments' | 'follow' }>(), { mode: 'moments' })
</script>

<template>
  <aside class="feed-rail" aria-label="动态信息">
    <section class="rail-card rail-card--accent">
      <p class="rail-card__eyebrow">
        <AppIcon :name="mode === 'moments' ? 'comment' : 'heart'" :size="14" />
        {{ mode === 'moments' ? '动态广场' : '关注时间线' }}
      </p>
      <h2 class="rail-card__title">
        {{ mode === 'moments' ? '记录你的罪恶城日常' : '把喜欢的人留在时间线里' }}
      </h2>
      <p class="rail-card__text">
        {{ mode === 'moments'
          ? '一句话、一张图，或者一段刚打完的任务。发出来，让同好看见。'
          : '关注玩家、圈主和常聊的人，他们的主题、动态和回复会汇总到这里。' }}
      </p>
      <NuxtLink
        class="pill pill--fill rail-card__cta"
        :to="mode === 'moments' ? '/space/compose' : '/sections'"
      >
        <AppIcon :name="mode === 'moments' ? 'plus' : 'grid'" :size="15" />
        {{ mode === 'moments' ? '发一条动态' : '去找圈子' }}
      </NuxtLink>
    </section>

    <section class="rail-card">
      <h3 class="rail-card__h">
        <AppIcon name="compass" :size="15" />
        逛逛别处
      </h3>
      <nav class="rail-links" aria-label="动态相关入口">
        <NuxtLink to="/moments">
          <AppIcon name="comment" :size="15" />
          <span>全站动态</span>
          <AppIcon class="rail-links__go" name="chevron" :size="13" />
        </NuxtLink>
        <NuxtLink to="/sections">
          <AppIcon name="grid" :size="15" />
          <span>圈子广场</span>
          <AppIcon class="rail-links__go" name="chevron" :size="13" />
        </NuxtLink>
        <NuxtLink to="/rank">
          <AppIcon name="trophy" :size="15" />
          <span>本期榜单</span>
          <AppIcon class="rail-links__go" name="chevron" :size="13" />
        </NuxtLink>
      </nav>
    </section>

    <p class="rail-note">
      <AppIcon name="shield" :size="14" />
      公开动态全站可见；私密动态只留在发布者自己的主页。
    </p>
  </aside>
</template>
