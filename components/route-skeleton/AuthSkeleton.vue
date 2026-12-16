<template>
        <div v-if="variant === 'auth'" class="rs-auth">
          <div class="rs-auth__copy">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--headline" />
            <span class="rs-line rs-line--sub" />
            <span class="rs-line rs-line--short" />
          </div>
          <div class="rs-panel rs-form__card">
            <span class="rs-line rs-line--name" />
            <div v-for="i in 3" :key="i" class="rs-field">
              <span class="rs-line rs-line--sm" />
              <span class="rs-field__box" />
            </div>
            <span class="rs-button rs-button--wide" />
            <span class="rs-line rs-line--short" />
          </div>
        </div>

        <div v-else class="rs-form">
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
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
