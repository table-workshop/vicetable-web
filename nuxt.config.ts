export default defineNuxtConfig({
  ssr: true,
  compatibilityDate: '2026-11-01',
  css: ['~/assets/css/index.css'],
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'ViceTable · Table Workshop 的 GTA6 社区',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'ViceTable 是 Table Workshop 的 GTA6 社区：罪恶城情报、服务器插件实战、圈子与动态。'
        },
        { name: 'theme-color', content: '#1a1410' }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Young+Serif&family=Instrument+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap'
        }
      ]
    }
  },
  runtimeConfig: {
    // 服务端直连 Java API：Host 头即 gtaapi.tbwork.cn，天然通过域名授权
    apiBase: 'https://gtaapi.tbwork.cn',
    // 会话快照的签名密钥：只用于给 vt_sess / vt_rm 做 HMAC。
    // 换掉它等于让所有已登录用户的浏览器「资料快照」失效（token 本身不受影响，
    // 下次请求会自动用 vt_token 重新回源刷新）。
    // 生产用 NUXT_SESSION_SECRET 覆盖；没配就用这个固定值，保证重启后不把所有人踢下线。
    sessionSecret: process.env.NUXT_SESSION_SECRET || 'vicetable-sess-v1-9f3c7a1e',
    public: {
      apiBase: 'https://gtaapi.tbwork.cn',
      multiAppKey: 'NrhhpE5P'
    }
  },
  nitro: {
    compressPublicAssets: true
  }
})