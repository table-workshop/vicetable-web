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

        <div v-else-if="variant === 'post'" class="rs-layout">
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

        <div v-else-if="variant === 'shop'" class="rs-page">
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

        <div v-else-if="variant === 'me'" class="rs-page">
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

        <div v-else-if="variant === 'messages'" class="rs-page">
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

        <div v-else-if="variant === 'settings'" class="rs-narrow">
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

        <div v-else-if="variant === 'auth'" class="rs-auth">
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

        <div v-else-if="variant === 'editor'" class="rs-page">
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
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
const { visible, variant } = useRouteSkeleton()
</script>
