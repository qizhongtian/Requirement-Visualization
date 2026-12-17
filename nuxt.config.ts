export default defineNuxtConfig({
  compatibilityDate: '2026-12-17',
  ssr: false,
  devtools: { enabled: false },
  modules: ['@pinia/nuxt', '@vueuse/nuxt', '@nuxt/eslint'],
  imports: {
    presets: [
      {
        from: 'naive-ui',
        imports: ['useMessage', 'useDialog', 'useNotification'],
      },
    ],
  },
  css: [
    '@fontsource-variable/manrope/index.css',
    '@fontsource-variable/jetbrains-mono/index.css',
    '~/assets/styles/main.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'AI Prototype Studio',
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      meta: [
        { name: 'description', content: '将 HTML 需求文档转换为可交互、可标注、可导出的产品原型工作台。' },
        { name: 'theme-color', content: '#f7f6f2' },
      ],
    },
  },
  runtimeConfig: {
    sessionSecret: '',
    accessCode: 'demo',
    storageDriver: 'file',
    databaseUrl: '',
    s3Endpoint: '',
    s3Region: 'us-east-1',
    s3Bucket: '',
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    s3ForcePathStyle: true,
    aiApiKey: '',
    aiBaseUrl: 'https://api.openai.com/v1',
    aiModel: 'gpt-4.1-mini',
    aiApiStyle: 'responses',
    aiMaxRetries: '2',
    aiTimeoutMs: '45000',
    playwrightChromiumExecutablePath: '',
    public: {
      appName: 'AI Prototype Studio',
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
})
