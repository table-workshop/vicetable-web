<template>
        <div v-if="variant === 'shop'" class="rs-page">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
            <span class="rs-line rs-line--sub" />
          </div>
          <div class="rs-shop">
            <aside class="rs-panel rs-filter">
              <span class="rs-line rs-line--name" />
              <div v-for="i in 2" :key="i" class="rs-filter__group">
                <span class="rs-line rs-line--sm" />
                <span v-for="j in 4" :key="j" class="rs-line rs-line--short" />
              </div>
            </aside>
            <div class="rs-products">
              <div v-for="i in 6" :key="i" class="rs-panel rs-product-card">
                <span class="rs-thumb" />
                <span class="rs-card__body">
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                  <span class="rs-line rs-line--sm" />
                </span>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'product'" class="rs-product">
          <div class="rs-gallery rs-block" />
          <div class="rs-panel rs-buy">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--name" />
            <span class="rs-line rs-line--short" />
            <span class="rs-line rs-line--price" />
            <span class="rs-button rs-button--wide" />
            <span class="rs-button rs-button--wide rs-button--ghost" />
          </div>
          <div class="rs-panel rs-desc">
            <span class="rs-line rs-line--name" />
            <div v-for="i in 4" :key="i" class="rs-paragraph">
              <span class="rs-line" />
              <span class="rs-line" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'order'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
          </div>
          <div class="rs-panel rs-order">
            <div class="rs-order__goods">
              <span class="rs-thumb" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--price-sm" />
            </div>
            <div v-for="i in 3" :key="i" class="rs-order__line">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--meta" />
            </div>
          </div>
          <div class="rs-panel rs-form__card">
            <div v-for="i in 2" :key="i" class="rs-field">
              <span class="rs-line rs-line--sm" />
              <span class="rs-field__box" />
            </div>
            <span class="rs-button rs-button--wide" />
          </div>
        </div>

        <div v-else-if="variant === 'orders'" class="rs-layout">
          <div class="rs-main">
            <div class="rs-head">
              <span class="rs-line rs-line--kicker" />
              <span class="rs-line rs-line--title" />
            </div>
            <div class="rs-toolbar">
              <span v-for="i in 4" :key="i" class="rs-line rs-line--tab" />
            </div>
            <div class="rs-panel rs-list rs-list--orders">
              <div v-for="i in 5" :key="i" class="rs-order-row">
                <span class="rs-thumb" />
                <span class="rs-row__body">
                  <span class="rs-line" />
                  <span class="rs-line rs-line--short" />
                </span>
                <span class="rs-line rs-line--sm" />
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

        <div v-else-if="variant === 'me-orders'" class="rs-page">
          <div class="rs-panel rs-me-hero">
            <span class="rs-avatar rs-avatar--lg" />
            <span class="rs-me-hero__body">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
              <span class="rs-line rs-line--sm" />
            </span>
            <span class="rs-line rs-line--meta" />
          </div>
          <div class="rs-stats rs-stats--3">
            <div v-for="i in 3" :key="i" class="rs-panel rs-stat">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
          <div class="rs-panel rs-list">
            <div class="rs-toolbar">
              <span v-for="i in 4" :key="i" class="rs-line rs-line--tab" />
              <span class="rs-searchbar">
                <span class="rs-line" />
              </span>
            </div>
            <div class="rs-resultline">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
            <div v-for="i in 4" :key="i" class="rs-order-row">
              <span class="rs-thumb" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--meta" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'sellorders'" class="rs-narrow">
          <div class="rs-head">
            <span class="rs-line rs-line--kicker" />
            <span class="rs-line rs-line--title" />
          </div>
          <div class="rs-panel rs-list rs-list--orders">
            <div class="rs-resultline">
              <span class="rs-line rs-line--short" />
            </div>
            <div v-for="i in 5" :key="i" class="rs-order-row">
              <span class="rs-thumb" />
              <span class="rs-row__body">
                <span class="rs-line" />
                <span class="rs-line rs-line--short" />
              </span>
              <span class="rs-line rs-line--meta" />
            </div>
          </div>
        </div>

        <div v-else-if="variant === 'shop-mine'" class="rs-page">
          <div class="rs-panel rs-me-hero">
            <span class="rs-avatar rs-avatar--lg" />
            <span class="rs-me-hero__body">
              <span class="rs-line rs-line--name" />
              <span class="rs-line rs-line--short" />
              <span class="rs-line rs-line--sm" />
            </span>
            <span class="rs-button" />
          </div>
          <div class="rs-stats rs-stats--3">
            <div v-for="i in 3" :key="i" class="rs-panel rs-stat">
              <span class="rs-line rs-line--sm" />
              <span class="rs-line rs-line--short" />
            </div>
          </div>
          <div class="rs-layout">
            <div class="rs-main">
              <div class="rs-panel rs-shop-panel">
                <div class="rs-toolbar">
                  <span class="rs-line rs-line--sm" />
                  <span class="rs-line rs-line--short" />
                  <span class="rs-button rs-button--ghost" />
                </div>
                <div class="rs-products">
                  <div v-for="i in 6" :key="i" class="rs-panel rs-product-card">
                    <span class="rs-thumb" />
                    <span class="rs-card__body">
                      <span class="rs-line" />
                      <span class="rs-line rs-line--short" />
                      <span class="rs-line rs-line--sm" />
                    </span>
                  </div>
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
</template>

<script setup lang="ts">
/** 由 RouteSkeleton 根据路由选中的页面域，决定本组内的骨架形状。 */
defineProps<{ variant: string }>()
</script>
