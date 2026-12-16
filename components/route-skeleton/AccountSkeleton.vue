<template>
        <div v-if="variant === 'me'" class="rs-page">
          <div class="rs-panel rs-me-hero">
            <span class="rs-avatar rs-avatar--lg" />
            <span class="rs-me-hero__body">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
              <span class="rs-line rs-line--sm" />
            </span>
            <span class="rs-button" />
          </div>
          <div class="rs-stats rs-stats--4">
            <div v-for="i in 4" :key="i" class="rs-panel rs-stat">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
          <div class="rs-layout">
            <div class="rs-main">
              <div class="rs-cards">
                <div v-for="i in 3" :key="i" class="rs-card rs-panel">
                  <span class="rs-thumb" />
                  <span class="rs-card__body">
                    <span class="rs-line" />
                    <span class="rs-line rs-line--short" />
                  </span>
                </div>
              </div>
              <div class="rs-panel rs-list">
                <div v-for="i in 3" :key="i" class="rs-row">
                  <span class="rs-avatar" />
                  <span class="rs-row__body">
                    <span class="rs-line" />
                    <span class="rs-line rs-line--short" />
                  </span>
                  <span class="rs-line rs-line--meta" />
                </div>
              </div>
            </div>
            <aside class="rs-rail">
              <div v-for="i in 2" :key="i" class="rs-panel rs-rail__card">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </div>
            </aside>
          </div>
        </div>

        <div v-else-if="variant === 'me-list'" class="rs-layout">
          <div class="rs-main">
            <div class="rs-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--title" />
              <span class="rs-line rs-line--sub" />
            </div>
            <div class="rs-toolbar">
              <span v-for="i in 4" :key="i" class="rs-line rs-line--tab" />
              <span class="rs-button rs-button--ghost" />
            </div>
            <div class="rs-panel rs-list">
              <div v-for="i in 6" :key="i" class="rs-row">
                <span class="rs-avatar" />
                <span class="rs-row__body">
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                </span>
                <span class="rs-line rs-line--meta" />
              </div>
            </div>
          </div>
          <aside class="rs-rail">
            <div v-for="i in 2" :key="i" class="rs-panel rs-rail__card">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
            </div>
          </aside>
        </div>

        <div v-else-if="variant === 'wallet'" class="rs-page">
          <div class="rs-panel rs-wallet-hero">
            <span class="rs-wallet-hero__body">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
            </span>
            <span class="rs-figures">
              <span v-for="i in 2" :key="i" class="rs-figure">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line rs-line--price-sm" />
              </span>
            </span>
          </div>
          <div class="rs-layout">
            <div class="rs-main">
              <div class="rs-panel rs-list">
                <div v-for="i in 5" :key="i" class="rs-row">
                  <span class="rs-avatar rs-avatar--square" />
                  <span class="rs-row__body">
                    <span class="rs-line" />
                    <span class="rs-line rs-line--short" />
                  </span>
                  <span class="rs-line rs-line--meta" />
                </div>
              </div>
            </div>
            <aside class="rs-rail">
              <div class="rs-panel rs-rail__card">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line" />
                <span class="rs-button rs-button--wide" />
              </div>
            </aside>
          </div>
        </div>

        <div v-else-if="variant === 'task'" class="rs-page">
          <div class="rs-panel rs-level">
            <span class="rs-line rs-line--name" />
            <span class="rs-line rs-line--short" />
            <span class="rs-progress" />
          </div>
          <div class="rs-task-groups">
            <div v-for="i in 3" :key="i" class="rs-panel rs-task-group">
              <span class="rs-line rs-line--name" />
              <div v-for="j in 3" :key="j" class="rs-task-row">
                <span class="rs-avatar" />
                <span class="rs-row__body">
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                </span>
                <span class="rs-line rs-line--meta" />
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'signin'" class="rs-page">
          <div class="rs-panel rs-signin-hero">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--name" />
            <span class="rs-line rs-line--short" />
            <div class="rs-days">
              <span v-for="i in 7" :key="i" class="rs-day" />
            </div>
          </div>
          <div class="rs-panel rs-form__card">
            <span class="rs-line rs-line--name" />
            <span class="rs-progress" />
            <span class="rs-button rs-button--wide" />
          </div>
        </div>

        <div v-else-if="variant === 'invite'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-invite">
            <div class="rs-panel rs-invite__code">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--price" />
              <span class="rs-button rs-button--wide" />
            </div>
            <div class="rs-panel rs-form__card">
              <div v-for="i in 2" :key="i" class="rs-field">
                <span class="rs-line rs-line--sm" />
                <span class="rs-field__box" />
              </div>
              <span class="rs-button" />
            </div>
          </div>
          <div class="rs-panel rs-list">
            <div v-for="i in 4" :key="i" class="rs-row">
              <span class="rs-avatar" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--meta" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'vip'" class="rs-narrow">
          <div class="rs-panel rs-me-hero">
            <span class="rs-avatar rs-avatar--lg" />
            <span class="rs-me-hero__body">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
            </span>
            <span class="rs-line rs-line--meta" />
          </div>
          <div class="rs-plans">
            <div v-for="i in 3" :key="i" class="rs-panel rs-plan">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--price-sm" />
              <span class="rs-line rs-line--short" />
              <span class="rs-button rs-button--wide" />
            </div>
          </div>
          <div class="rs-panel rs-list">
            <div v-for="i in 3" :key="i" class="rs-row">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'verify'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-panel rs-form__card">
            <span class="rs-line rs-line--name" />
            <div v-for="i in 2" :key="i" class="rs-field">
              <span class="rs-line rs-line--sm" />
              <span class="rs-field__box" />
            </div>
            <span class="rs-upload" />
            <span class="rs-button rs-button--wide" />
          </div>
        </div>
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
