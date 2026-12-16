<template>
        <div v-if="variant === 'messages'" class="rs-page">
          <div class="rs-panel rs-msg-hero">
            <span class="rs-msg-hero__body">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
              <span class="rs-facts">
                <span v-for="i in 3" :key="i" class="rs-fact">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-line rs-line--short" />
                </span>
              </span>
            </span>
            <span class="rs-radar">
              <span />
            </span>
          </div>
          <div class="rs-channels">
            <div v-for="i in 3" :key="i" class="rs-panel rs-channel">
              <span class="rs-avatar rs-avatar--square" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
            </div>
          </div>
          <div class="rs-layout">
            <div class="rs-main">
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
              <div class="rs-panel rs-rail__card">
                <span class="rs-line rs-line--sm" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </div>
            </aside>
          </div>
        </div>

        <div v-else-if="variant === 'groups'" class="rs-page">
          <div class="rs-panel rs-groups-hero">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--name" />
            <span class="rs-line rs-line--short" />
          </div>
          <div class="rs-chat">
            <div class="rs-panel rs-chat__list">
              <div class="rs-chat__head">
                <span class="rs-line rs-line--name" />
                <span class="rs-line rs-line--short" />
              </div>
              <div v-for="i in 6" :key="i" class="rs-chat__row">
                <span class="rs-avatar rs-avatar--square" />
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
        </div>

        <div v-else-if="variant === 'system'" class="rs-page">
          <div class="rs-panel rs-msg-hero rs-msg-hero--compact">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--name" />
            <span class="rs-line rs-line--short" />
          </div>
          <div class="rs-panel rs-list rs-list--system">
            <div v-for="i in 6" :key="i" class="rs-system-row">
              <span class="rs-avatar rs-avatar--square" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--meta" />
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

        <div v-else-if="variant === 'chat-info'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
          </div>
          <div class="rs-panel rs-chat-info">
            <span class="rs-avatar rs-avatar--lg rs-avatar--square" />
            <span class="rs-row__body">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
            </span>
          </div>
          <div class="rs-panel rs-list">
            <div v-for="i in 5" :key="i" class="rs-row">
              <span class="rs-avatar rs-avatar--square" />
              <span class="rs-row__body">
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
