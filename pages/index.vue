<template>
  <main class="home">
    <!-- 首屏：左文案 + 右焦点主题 -->
    <section class="home-hero">
      <div class="container home-hero__inner">
        <div class="home-hero__copy">
          <p class="eyebrow">TABLE WORKSHOP · GTA VI COMMUNITY</p>
          <h1 class="home-hero__title">罪恶城<br><span>玩家社区</span></h1>
          <p class="home-hero__lead">
            开服情报、插件实战、圈子里的人和事。发帖、讨论、交易，都在这里。
          </p>
          <div class="home-hero__acts">
            <NuxtLink v-if="auth.logged" class="btn btn--primary" to="/compose"><AppIcon name="plus" :size="17" /><span>发布主题</span></NuxtLink>
            <NuxtLink v-else class="btn btn--primary" to="/login"><AppIcon name="user" :size="17" /><span>加入社区</span></NuxtLink>
            <NuxtLink class="btn" to="/sections"><AppIcon name="grid" :size="17" /><span>浏览圈子</span></NuxtLink>
          </div>
        </div>

        <NuxtLink v-if="feature" class="home-hero__feature" :to="`/post/${feature.id}`">
          <img v-if="img(feature)" class="home-hero__pic" :src="img(feature)" :alt="feature.title" fetchpriority="high" decoding="async">
          <span class="home-hero__veil" />
          <span class="home-hero__tag">{{ feature.sectionJson?.name || '焦点主题' }}</span>
          <strong class="home-hero__ftitle">{{ clipText(feature.title, 54) }}</strong>
          <span class="home-hero__fmeta">
            {{ feature.userJson?.name || '匿名' }}
            <span class="home-hero__fstat"><AppIcon name="eye" :size="13" />{{ formatNumber(feature.views) }}</span>
            <span class="home-hero__fstat"><AppIcon name="heart" :size="13" />{{ formatNumber(feature.likes) }}</span>
          </span>
        </NuxtLink>
        <div v-else class="home-hero__feature home-hero__feature--empty">
          <span class="eyebrow">等待第一条主题</span>
          <strong class="home-hero__ftitle">这个社区还很安静</strong>
          <span class="home-hero__fmeta">登录后发一帖，把话题带起来。</span>
        </div>
      </div>
    </section>

    <div class="container home-wrap">
      <div class="home-main">
        <p v-if="notice" class="notice">
          <span class="notice__tag"><AppIcon name="bell" :size="14" />公告</span>
          <span class="notice__text" :title="notice">{{ notice }}</span>
        </p>

        <!-- 焦点轮播：有图才显示 -->
        <section v-if="swiper.length" class="spot" aria-label="焦点主题">
          <div class="spot__row">
            <NuxtLink v-for="p in swiper.slice(0, 3)" :key="'s' + p.id" class="spot__item" :to="`/post/${p.id}`">
              <img :src="img(p)" :alt="p.title" loading="lazy">
              <span class="spot__cap">{{ clipText(p.title, 32) }}</span>
            </NuxtLink>
          </div>
        </section>

        <section class="block">
          <div class="block-head">
            <h2>最新主题</h2>
            <div class="block-head__side">
              <span>{{ rows.length }} 条</span>
              <NuxtLink to="/search">全部主题</NuxtLink>
            </div>
          </div>

          <div class="topic-list">
            <template v-for="r in rows" :key="r.key">
              <a
                v-if="r.ad"
                class="topic topic--ad"
                :href="r.ad.url || '/#circles'"
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                <img v-if="r.ad.img" class="topic__thumb" :src="r.ad.img" :alt="r.ad.name || '广告'" loading="lazy">
                <div class="topic__body">
                  <p class="topic__ad">广告</p>
                  <p class="topic__title">{{ r.ad.name || '推广位' }}</p>
                </div>
              </a>
              <PostCard v-else :post="r.post" :names="postNames" />
            </template>
          </div>

          <div class="more-row">
            <button v-if="hasMore" class="pill" type="button" :disabled="busy" @click="loadMore">
              <AppIcon name="plus" :size="15" />{{ busy ? '加载中' : '加载更多主题' }}
            </button>
            <span v-else>没有更多主题了</span>
            <span v-if="note" class="more-row__note">{{ note }}</span>
          </div>
        </section>

        <section id="circles" class="block">
          <div class="block-head">
            <h2>精选圈子</h2>
            <div class="block-head__side">
              <NuxtLink to="/sections">所有圈子</NuxtLink>
            </div>
          </div>
          <div class="circle-grid">
            <NuxtLink v-for="s in sections" :key="'c' + s.id" class="circle" :to="`/section/${s.id}`">
              <span class="circle__face" :style="s.pic ? { backgroundImage: `url(${s.pic})` } : {}">
                <template v-if="!s.pic">{{ firstGlyph(s.name) }}</template>
              </span>
              <span class="circle__body">
                <strong>{{ s.name }}</strong>
                <span>{{ formatNumber(s.postNum) }} 主题 · {{ formatNumber(s.followNum) }} 成员</span>
              </span>
            </NuxtLink>
          </div>
        </section>
      </div>

      <aside class="home-aside" aria-label="社区侧栏">
        <section class="side-card">
          <div class="side-card__head">
            <h3>热议主题</h3>
            <NuxtLink to="/rank">榜单</NuxtLink>
          </div>
          <ol class="hot-list">
            <li v-for="(p, i) in hot.slice(0, 6)" :key="'h' + p.id">
              <NuxtLink :to="`/post/${p.id}`">
                <span class="hot-list__no">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="hot-list__body">
                  <strong>{{ clipText(p.title, 34) }}</strong>
                  <em>{{ p.sectionJson?.name || '社区' }} · {{ formatNumber(p.views) }} 阅读</em>
                </span>
              </NuxtLink>
            </li>
          </ol>
          <p v-if="!hot.length" class="side-card__empty">暂时没有热议主题</p>
        </section>

        <section v-if="grid.length" class="side-card">
          <div class="side-card__head">
            <h3>最多赞</h3>
          </div>
          <ul class="like-list">
            <li v-for="p in grid.slice(0, 5)" :key="'g' + p.id">
              <NuxtLink :to="`/post/${p.id}`">
                <span class="like-list__title">{{ clipText(p.title, 30) }}</span>
                <span class="like-list__num">{{ formatNumber(p.likes) }} 赞</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <section class="side-card side-card--cta">
          <p class="eyebrow">JOIN THE COMMUNITY</p>
          <h3>在罪恶城留下你的名字</h3>
          <p class="side-card__desc">注册后可以发帖、回复、关注圈子，也能在商城挂单。</p>
          <NuxtLink v-if="!auth.logged" class="btn btn--primary" to="/login">登录 / 注册</NuxtLink>
          <NuxtLink v-else class="btn btn--primary" to="/space/compose">发布动态</NuxtLink>
        </section>
      </aside>
    </div>
  </main>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/formatApp'
import { clipText, firstGlyph } from '~/utils/text'
import { postImages } from '~/utils/postMedia'
import { collectMentionUids } from '~/utils/mention'
import type { StarPost } from '~/types/starpro'

/** 首页取数与翻页在 useHomeFeed，这里只排版 */
const feed = await useHomeFeed()
const auth = useAuth()
const { swiper, notice, top, grid, hot, sections, rows, busy, note, hasMore, loadMore } = feed
const badges = useUserBadges()
const postNames = ref<Record<string, string>>({})

async function hydratePostNames() {
  const uids = collectMentionUids(rows.value.filter((row) => !row.ad).map((row) => row.post?.text))
  if (!uids.length) {
    postNames.value = {}
    return
  }
  await badges.ensure(uids)
  postNames.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
}
await hydratePostNames()
watch(() => rows.value.filter((row) => !row.ad).map((row) => row.post?.text || '').join('|'), () => void hydratePostNames())

const img = (p: StarPost) => postImages(p)[0] || ''
/** 焦点主题：优先轮播，其次置顶，最后取最新第一条 */
const feature = computed<StarPost | null>(() => swiper.value[0] || top.value[0] || rows.value.find(r => !r.ad)?.post || null)

useHead({
  title: 'ViceTable · 罪恶城 GTA6 玩家社区',
  meta: [{ name: 'description', content: '罪恶城 GTA6 玩家社区：开服情报、插件实战、圈子、主题与交易。' }]
})
</script>
