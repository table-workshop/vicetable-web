<template>
        <div v-if="variant === 'editor'" class="rs-page">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-layout">
            <div class="rs-main">
              <div class="rs-panel rs-form__card">
                <div class="rs-field">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-field__box" />
                </div>
                <div class="rs-field">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-field__box rs-field__box--tall" />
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
        </div>

        <div v-else-if="variant === 'report'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
          </div>
          <div class="rs-panel rs-form__card">
            <span class="rs-line rs-line--name" />
            <div v-for="i in 3" :key="i" class="rs-option">
              <span class="rs-radio" />
              <span class="rs-line rs-line--short" />
            </div>
            <span class="rs-field__box rs-field__box--tall" />
            <span class="rs-button rs-button--wide" />
          </div>
        </div>
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
