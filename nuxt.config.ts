export default defineNuxtConfig({
  ssr: true,
  compatibilityDate: '2026-11-01',
  css: ['~/assets/site.css'],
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
    public: {
      apiBase: 'https://gtaapi.tbwork.cn',
      multiAppKey: 'NrhhpE5P'
    }
  },
  nitro: {
    compressPublicAssets: true
  }
})