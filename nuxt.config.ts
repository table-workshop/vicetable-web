export default defineNuxtConfig({
  ssr: true,
  compatibilityDate: '2026-11-01',
  css: ['~/assets/css/index.css'],
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN', 'data-theme': 'light' },
      title: 'ViceTable · Table Workshop 的 GTA6 社区',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'ViceTable 是 Table Workshop 的 GTA6 社区：罪恶城情报、服务器插件实战、圈子与动态。'
        },
        { key: 'theme-color', name: 'theme-color', content: '#f7f5f0' }
      ],
      link: [
        {
          rel: 'preload',
          href: '/fonts/inter-latin-var.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: ''
        }
      ]
    }
  },
  runtimeConfig: {
    // 会话快照 HMAC 与签到/领奖签名密钥，只从环境变量读取。
    sessionSecret: process.env.NUXT_SESSION_SECRET || '',
    claimSecret: process.env.NUXT_CLAIM_SECRET || '',
    public: {
      multiAppKey: 'NrhhpE5P'
    }
  },
  nitro: {
    compressPublicAssets: true
  }
})