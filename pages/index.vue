<template>
  <main>
    <form class="vice-search" action="/search" role="search">
      <input name="q" type="search" placeholder="搜索一下" aria-label="搜索帖子" />
      <button class="vice-search__go" type="submit">搜</button>
    </form>

    <section class="vice" aria-label="罪恶城">
      <img class="vice__img" src="/vice/hero.jpg" alt="罪恶城天际线" fetchpriority="high" decoding="async" />
      <div class="vice__scrim" />
      <div class="container vice__body">
        <h1 class="vice__word"><span class="vice__kicker">TABLE WORKSHOP · GTA VI</span>罪恶城</h1>
        <p class="vice__sub">VICE TABLE<span>服务器好不好，插件说了算</span><span class="vice__avail">LEONIDA · NOW AVAILABLE</span></p>
      </div>
    </section>

    <!-- 轮播 + 公告同属一块（App pages/tabPage/home.vue:53-57 的公告条就紧贴在轮播与置顶之间，
         不单独占一段）。
         数据源：`SProMultiApp/info` 的 `noticeContent` —— 后台字段表里它是
         `{"key":"noticeContent","labelCn":"公告内容","description":"首页滚动公告显示内容，支持简单 HTML/CSS"}`
         （`typecho_multi_app.publicFieldMeta`，categoryId=home），也就是新版后台「公告内容」这一项。
         v2 配置里没有公告开关键，所以以内容非空为准，不去猜开关。 -->
    <section v-if="swiper.length || swiperAd.length || notice" class="band" aria-label="轮播与公告">
      <div class="container">
        <div v-if="swiper.length || swiperAd.length" class="rail rail--slides">
          <NuxtLink v-for="p in swiper" :key="'s' + p.id" class="slide" :to="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="slide__cap">{{ cutText(p.title, 40) }}</span>
          </NuxtLink>
          <!-- 与 App pages/tabPage/home.vue:1872-1884 同款：swiperTzList = swiper.concat(swiperAdList)，
               广告图排在帖子后面。后台 adimg2 当前 adimage_sl=0，所以这块通常是空的。 -->
          <a
            v-for="(a, i) in swiperAd"
            :key="'sa' + i"
            class="slide"
            :href="a.url || '/#circles'"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            <img :src="a.img" alt="轮播广告" loading="lazy" />
            <span class="slide__cap">{{ a.cap }}</span>
          </a>
        </div>

        <p v-if="notice" class="notice__row">
          <span class="notice__tag">公告</span>
          <span class="notice__text" :title="notice">{{ notice }}</span>
        </p>
      </div>
    </section>

    <section v-if="top.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>全站置顶</h2>
        </div>
        <div class="rail">
          <NuxtLink v-for="p in top" :key="'t' + p.id" class="card card--sm" :to="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="card__sec">{{ p.sectionJson?.name || '社区' }}</span>
            <span class="card__title">{{ cutText(p.title, 34) }}</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section id="picks" v-if="grid.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>最多赞</h2>
        </div>
        <div class="grid2">
          <PostCard v-for="p in grid" :key="'g' + p.id" :post="p" density="grid" />
        </div>
      </div>
    </section>

    <section id="circles" class="section section--shelf">
      <div class="container">
        <div class="sec-head">
          <h2>圈子推荐</h2>
          <!-- 与 App pages/tabPage/home.vue:97-101 同款：标题右侧「所有圈子」跳到圈子总览。
               网页端没有 /pages/forum/section 的对应页，链到榜单页的圈子榜（那里列了全部圈子）。 -->
          <NuxtLink to="/sections">所有圈子</NuxtLink>
        </div>
        <div class="sects">
          <NuxtLink v-for="s in sections" :key="'s' + s.id" class="sect" :to="`/section/${s.id}`">
            <span class="sect__face" :style="s.pic ? { backgroundImage: `url(${s.pic})` } : {}">
              <template v-if="!s.pic">{{ firstGlyph(s.name) }}</template>
            </span>
            <span class="sect__name">{{ s.name }}</span>
            <span class="sect__num">{{ s.followNum || 0 }} 人加入</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section v-if="hot.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>近期热帖</h2>
        </div>
        <div class="rail">
          <NuxtLink v-for="p in hot" :key="'h' + p.id" class="card card--md" :to="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="card__sec">{{ p.sectionJson?.name || '社区' }}</span>
            <span class="card__title">{{ cutText(p.title, 40) }}</span>
            <span class="card__meta">
              <span>{{ p.views || 0 }} 浏览</span>
              <span>{{ p.likes || 0 }} 赞</span>
            </span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section id="recent" v-if="recent.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>最近热论</h2>
        </div>
        <div class="pcs">
          <PostCard v-for="p in recent" :key="'r' + p.id" :post="p" />
        </div>
      </div>
    </section>

    <section id="latest" class="section">
      <div class="container">
        <div class="sec-head">
          <h2>最新发布</h2>
          <NuxtLink v-if="auth.logged" to="/follow">关注动态</NuxtLink>
        </div>
        <div class="pcs">
          <template v-for="r in rows" :key="r.key">
            <!-- 与 App pages/components/forumCardItem.vue:2 同款：isAds==1 时整张卡跳到广告地址，
                 标题用 name、标签写「广告」。后台 type=0 目前没有数据，所以平时不会出现。 -->
            <a
              v-if="r.ad"
              class="pc pc--ads"
              :href="r.ad.url || '/#circles'"
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              <img v-if="r.ad.img" class="pc__adsimg" :src="r.ad.img" :alt="r.ad.name || '广告'" loading="lazy" />
              <div class="pc__main">
                <p class="pc__adstag">广告</p>
                <p class="pc__title">{{ r.ad.name || '推广位' }}</p>
              </div>
            </a>
            <PostCard v-else :post="r.post" />
          </template>
        </div>
        <div class="more-row">
          <button v-if="hasMore" class="pill" type="button" :disabled="busy" @click="loadMore">
            {{ busy ? '取' : '更多' }}
          </button>
          <span v-else>到底了</span>
          <span v-if="note" class="more-row__note">{{ note }}</span>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { cutText } from '~/utils/richText'
import { firstGlyph } from '~/utils/text'
import { postImages } from '~/utils/postMedia'
import type { StarPost } from '~/types/starpro'

/** 首页的取数与翻页都在 useHomeFeed 里，这里只排版 */
const feed = await useHomeFeed()
const auth = useAuth()
const { swiper, swiperAd, notice, top, grid, hot, recent, sections, rows, busy, note, hasMore, loadMore } = feed

const img = (p: StarPost) => postImages(p)[0] || ''

useHead({
  title: 'ViceTable · Table Workshop 的 GTA6 社区',
  meta: [{ name: 'description', content: '罪恶城 GTA6 的玩家社区：开服情报、插件实战、圈子与帖子。' }]
})
</script>
