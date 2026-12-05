<template>
  <Transition name="rs-fade">
    <div
      v-if="visible"
      class="route-skeleton"
      :data-variant="variant"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span class="visually-hidden">页面加载中</span>

      <div class="route-skeleton__inner container" aria-hidden="true">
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

        <div v-else-if="variant === 'detail'" class="rs-layout">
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
            </div>
            <div class="rs-cover rs-block" />
            <div class="rs-panel rs-article">
              <div v-for="i in 6" :key="i" class="rs-paragraph">
                <span v-if="i === 1 || i === 4" class="rs-line rs-line--sm" />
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
          <div class="rs-stats">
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

        <div v-else-if="variant === 'chat'" class="rs-chat">
          <div class="rs-panel rs-chat__list">
            <div class="rs-chat__head">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
            </div>
            <div v-for="i in 7" :key="i" class="rs-chat__row">
              <span class="rs-avatar" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
            </div>
          </div>
          <div class="rs-panel rs-chat__main">
            <div class="rs-chat__head">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
            </div>
            <div class="rs-chat__messages">
              <span v-for="i in 4" :key="i" class="rs-bubble" :class="{ 'rs-bubble--right': i % 2 === 0 }" />
            </div>
            <div class="rs-input" />
          </div>
        </div>

        <div v-else-if="variant === 'form'" class="rs-form">
          <div class="rs-form__head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--headline" />
            <span class="rs-line rs-line--short" />
          </div>
          <div class="rs-panel rs-form__card">
            <div v-for="i in 4" :key="i" class="rs-field">
              <span class="rs-line rs-line--sm" />
              <span class="rs-field__box" />
            </div>
            <span class="rs-button rs-button--wide" />
          </div>
        </div>

        <div v-else class="rs-layout">
          <div class="rs-main">
            <div v-if="variant === 'hub'" class="rs-hero rs-hero--compact rs-block" />
            <div class="rs-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--title" />
              <span class="rs-line rs-line--sub" />
            </div>
            <div class="rs-tabs">
              <span v-for="i in 5" :key="i" class="rs-line rs-line--tab" />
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
              <span class="rs-line rs-line--short" />
            </div>
          </aside>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
const { visible, variant } = useRouteSkeleton()
</script>
