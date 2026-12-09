import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: {
    __MMOOMM_BROWSER_UI_CSS__: JSON.stringify(readFileSync(new URL('./src/browser-ui.css', import.meta.url), 'utf8'))
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/__tests__/**/*.test.ts']
  }
})
