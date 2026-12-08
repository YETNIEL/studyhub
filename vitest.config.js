import { defineConfig } from 'vitest/config'

// Logic tests only (shared/), so they are fast and never touch SQLite or React.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
})
