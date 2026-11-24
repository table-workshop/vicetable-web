<template>
  <div>
    <header class="slab">
      <div class="container slab__inner">
        <a class="slab__mark" href="/">ViceTable<span>Table Workshop</span></a>
        <nav class="slab__links" aria-label="主导航">
            <a href="/#circles">圈子</a>
          <a href="/search">搜索</a>
          <NuxtLink v-if="logged" to="/compose">发帖</NuxtLink>
          <NuxtLink to="/login">{{ logged ? '我的账号' : '登录' }}</NuxtLink>
          <a v-if="!logged" class="pill pill--nav" href="/login?mode=register">注册</a>
        </nav>
      </div>
    </header>

    <div class="page">
      <slot />
    </div>

    <footer class="foot">
      <div class="container">
        <p class="foot__mark">ViceTable<span>.</span></p>
        <div class="foot__grid">
          <div>
            <h3>社区</h3>
            <ul>
              <li><a href="/#circles">圈子</a></li>
              <li><a href="/search">搜索</a></li>
            </ul>
          </div>
          <div>
            <h3>Table Workshop</h3>
            <ul>
              <li><a href="https://gta.tbwork.cn/">GTA6 服务器与插件</a></li>
            </ul>
          </div>
          <div>
            <h3>关于</h3>
            <ul>
              <li><a href="/login">登录</a></li>
            </ul>
          </div>
        </div>
        <p class="foot__fine">
          <span>© 2026 Table Workshop</span>
          <span>ViceTable 是社区的名字，与 Rockstar Games 无关。</span>
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
const token = useCookie<string | null>('vt_token')
const logged = computed(() => Boolean(token.value))
</script>