<template>
        <div v-if="variant === 'home'" class="rs-layout">
          <div class="rs-main">
            <div class="rs-hero rs-block" />
            <div class="rs-cards">
              <div v-for="i in 3" :key="i" class="rs-card rs-panel">
                <span class="rs-thumb" />
                <span class="rs-card__body">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                </span>
              </div>
            </div>
            <div class="rs-panel rs-list">
              <div v-for="i in 5" :key="i" class="rs-row">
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
            <div v-for="i in 3" :key="i" class="rs-panel rs-rail__card">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
              <span class="rs-line rs-line--short" />
            </div>
          </aside>
        </div>

        <div v-else-if="variant === 'sections'" class="rs-page">
          <div class="rs-hero rs-hero--hub rs-block" />
          <div class="rs-stats rs-stats--3">
            <div v-for="i in 3" :key="i" class="rs-panel rs-stat">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
          <div class="rs-layout">
            <div class="rs-main">
              <div class="rs-tabs">
                <span v-for="i in 5" :key="i" class="rs-line rs-line--tab" />
              </div>
              <div class="rs-panel rs-board-list">
                <div v-for="i in 5" :key="i" class="rs-board">
                  <span class="rs-avatar rs-avatar--square" />
                  <span class="rs-board__body">
                    <span class="rs-line" />
                    <span class="rs-line rs-line--short" />
                  </span>
                  <span class="rs-board__side">
                    <span class="rs-line rs-line--sm" />
                    <span class="rs-line rs-line--sm" />
                  </span>
                </div>
              </div>
              <div class="rs-panel rs-faq">
                <div v-for="i in 3" :key="i" class="rs-faq__row">
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                </div>
              </div>
            </div>
            <aside class="rs-rail">
              <div v-for="i in 2" :key="i" class="rs-panel rs-rail__card">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
                <span class="rs-line rs-line--short" />
              </div>
            </aside>
          </div>
        </div>

        <div v-else-if="variant === 'section'" class="rs-page">
          <div class="rs-section-cover rs-block" />
          <div class="rs-section-head">
            <span class="rs-avatar rs-avatar--lg rs-avatar--square" />
            <span class="rs-section-head__body">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--sub" />
              <span class="rs-line rs-line--short" />
            </span>
            <span class="rs-section-head__actions">
              <span class="rs-button" />
              <span class="rs-button rs-button--ghost" />
            </span>
          </div>
          <div class="rs-tabs">
            <span v-for="i in 5" :key="i" class="rs-line rs-line--tab" />
          </div>
          <div class="rs-panel rs-table">
            <div class="rs-table__head">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--sm" />
            </div>
            <div v-for="i in 7" :key="i" class="rs-table__row">
              <span class="rs-avatar" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--meta" />
              <span class="rs-line rs-line--meta" />
              <span class="rs-line rs-line--meta" />
            </div>
          </div>
          <div class="rs-panel rs-endcard">
            <span class="rs-line rs-line--name" />
            <span class="rs-line rs-line--short" />
            <span class="rs-button" />
          </div>
        </div>

        <div v-else-if="variant === 'search'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
          </div>
          <div class="rs-searchbar">
            <span class="rs-line rs-line--short" />
            <span class="rs-button" />
          </div>
          <div class="rs-toolbar">
            <span v-for="i in 4" :key="i" class="rs-line rs-line--tab" />
          </div>
          <div class="rs-panel rs-list">
            <div v-for="i in 5" :key="i" class="rs-row">
              <span class="rs-avatar" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'rank'" class="rs-page">
          <div class="rs-panel rs-rank-hero">
            <div class="rs-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--title" />
              <span class="rs-line rs-line--sub" />
            </div>
            <div class="rs-facts">
              <span v-for="i in 3" :key="i" class="rs-fact">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line rs-line--short" />
              </span>
            </div>
          </div>
          <div class="rs-podium">
            <div v-for="i in 3" :key="i" class="rs-panel rs-podium__item" :class="`rs-podium__item--${i}`">
              <span class="rs-avatar rs-avatar--lg" />
              <span class="rs-line rs-line--short" />
              <span class="rs-line rs-line--sm" />
            </div>
          </div>
          <div class="rs-panel rs-rank-list">
            <div v-for="i in 8" :key="i" class="rs-rank-row">
              <span class="rs-rank-no" />
              <span class="rs-avatar" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--meta" />
            </div>
          </div>
        </div>
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
