import { defineConfig } from 'eslint/config'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  defineConfig([
    {
      ignores: ['.nuxt/**', '.output/**', 'dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**'],
    },
    {
      rules: {
        'vue/multi-word-component-names': 'off',
        'vue/html-self-closing': 'off',
      },
    },
  ]),
)
