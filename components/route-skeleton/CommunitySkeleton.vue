<template>
        <div v-if="variant === 'post'" class="rs-layout">
          <div class="rs-main">
            <div class="rs-detail-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--headline" />
              <span class="rs-line rs-line--headline rs-line--headline-short" />
            </div>
            <div class="rs-byline">
              <span class="rs-avatar" />
              <span class="rs-byline__body">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-button rs-button--ghost" />
            </div>
            <div class="rs-cover rs-block" />
            <div class="rs-panel rs-article">
              <div v-for="i in 5" :key="i" class="rs-paragraph">
                <span class="rs-line" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </div>
            </div>
          </div>
          <aside class="rs-rail">
            <div v-for="i in 3" :key="i" class="rs-panel rs-rail__card">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
            </div>
          </aside>
        </div>

        <div v-else-if="variant === 'space'" class="rs-layout">
          <div class="rs-main">
            <div class="rs-byline">
              <span class="rs-avatar" />
              <span class="rs-byline__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
            </div>
            <div class="rs-panel rs-article">
              <div v-for="i in 4" :key="i" class="rs-paragraph">
                <span class="rs-line" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </div>
              <div class="rs-article__media rs-block" />
            </div>
            <div class="rs-panel rs-comments">
              <span class="rs-line rs-line--name" />
              <div v-for="i in 3" :key="i" class="rs-comment">
                <span class="rs-avatar" />
                <span class="rs-row__body">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-line" />
                </span>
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

        <div v-else-if="variant === 'feed'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-toolbar">
            <span v-for="i in 3" :key="i" class="rs-line rs-line--tab" />
            <span class="rs-button rs-button--ghost" />
          </div>
          <div class="rs-feed">
            <div v-for="i in 3" :key="i" class="rs-panel rs-feed-card">
              <div class="rs-feed-card__byline">
                <span class="rs-avatar" />
                <span class="rs-row__body">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-line rs-line--short" />
                </span>
              </div>
              <div class="rs-feed-card__body">
                <span class="rs-line" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </div>
              <div v-if="i !== 2" class="rs-feed-card__media rs-block" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'follow'" class="rs-layout rs-follow">
          <div class="rs-main">
            <div class="rs-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--title" />
              <span class="rs-line rs-line--sub" />
            </div>
            <div class="rs-follow-lead">
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
            </div>
            <div class="rs-follow-list">
              <div v-for="i in 3" :key="i" class="rs-panel rs-follow-card">
                <div class="rs-feed-card__byline">
                  <span class="rs-avatar" />
                  <span class="rs-row__body">
                    <span class="rs-line rs-line--sm" />
                    <span class="rs-line rs-line--short" />
                  </span>
                </div>
                <div class="rs-feed-card__body">
                  <span class="rs-line" />
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                </div>
                <div v-if="i !== 2" class="rs-follow-card__quote">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-line rs-line--short" />
                </div>
                <div v-else class="rs-follow-card__media rs-block" />
              </div>
            </div>
          </div>
          <aside class="rs-rail">
            <div class="rs-panel rs-rail__card">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
              <span class="rs-button" />
            </div>
            <div class="rs-panel rs-rail__card">
              <span class="rs-line rs-line--sm" />
              <span v-for="i in 3" :key="i" class="rs-rail__row">
                <span class="rs-line rs-line--short" />
                <span class="rs-line rs-line--sm" />
              </span>
            </div>
            <div class="rs-panel rs-rail__note">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </aside>
        </div>

        <div v-else-if="variant === 'people'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-toolbar">
            <span v-for="i in 3" :key="i" class="rs-line rs-line--tab" />
          </div>
          <div class="rs-panel rs-people">
            <div v-for="i in 6" :key="i" class="rs-person">
              <span class="rs-avatar" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-button rs-button--ghost" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'profile'" class="rs-profile">
          <div class="rs-profile__cover rs-block" />
          <div class="rs-profile__identity">
            <span class="rs-avatar rs-avatar--lg" />
            <span class="rs-profile__name">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
            </span>
            <span class="rs-button" />
          </div>
          <div class="rs-stats rs-stats--4">
            <div v-for="i in 4" :key="i" class="rs-panel rs-stat">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
          <div class="rs-cards">
            <div v-for="i in 3" :key="i" class="rs-card rs-panel">
              <span class="rs-thumb" />
              <span class="rs-card__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
            </div>
          </div>
        </div>
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
