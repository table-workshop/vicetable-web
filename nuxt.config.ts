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
    // 会话快照的签名密钥：只用于给 vt_sess / vt_rm 做 HMAC。
    // 换掉它等于让所有已登录用户的浏览器「资料快照」失效（token 本身不受影响，
    // 下次请求会自动用 vt_token 重新回源刷新）。
    // 生产必须用 NUXT_SESSION_SECRET 注入（见 .env.example）；本地 dev 允许用固定值，
    // 免得 clone 下来跑不起来——但构建产物（NODE_ENV=production）缺密钥会直接报 500。
    sessionSecret: process.env.NUXT_SESSION_SECRET || (process.env.NODE_ENV === 'development' ? 'vicetable-dev-only-secret' : ''),
    // 签到/领奖签名密钥：只在服务端使用，绝不能透给浏览器。
    // 默认值等于 App 与后台当前配置；后台轮换时用 NUXT_CLAIM_SECRET 覆盖即可。
    claimSecret: process.env.NUXT_CLAIM_SECRET || '55wkHXpW8QsG6AVXN5T4',
    public: {
      multiAppKey: 'NrhhpE5P'
    }
  },
  nitro: {
    compressPublicAssets: true
  }
})