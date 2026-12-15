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
        { key: 'theme-color', name: 'theme-color', content: '#f3f1eb' }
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
      // 多应用 V2 的公开 appKey；不是密钥，但每个部署必须使用自己获授权的应用。
      // 不在源码中提供任何作者或示例默认值，安装时由安装脚本写入。
      multiAppKey: process.env.NUXT_PUBLIC_MULTI_APP_KEY || ''
    }
  },
  nitro: {
    compressPublicAssets: true
  }
})
