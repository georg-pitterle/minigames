import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['{packages,games,tools,hub}/**/*.test.ts'],
  },
})
