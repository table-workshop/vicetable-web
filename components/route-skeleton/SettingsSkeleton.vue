<template>
        <div v-if="variant === 'settings'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-panel rs-settings">
            <div v-for="i in 6" :key="i" class="rs-settings__row">
              <span class="rs-avatar rs-avatar--square" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-chevron" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'settings-list'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
          </div>
          <div class="rs-panel rs-settings">
            <div v-for="i in 5" :key="i" class="rs-settings__row">
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-toggle" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'settings-form'" class="rs-layout">
          <div class="rs-main">
            <div class="rs-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--title" />
            </div>
            <div class="rs-panel rs-form__card">
              <div v-for="i in 4" :key="i" class="rs-field">
                <span class="rs-line rs-line--sm" />
                <span class="rs-field__box" />
              </div>
              <span class="rs-button" />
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

        <div v-else-if="variant === 'legal'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-panel rs-legal">
            <div v-for="i in 5" :key="i" class="rs-paragraph">
              <span v-if="i === 1 || i === 4" class="rs-line rs-line--name" />
              <span class="rs-line" />
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
        </div>
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
