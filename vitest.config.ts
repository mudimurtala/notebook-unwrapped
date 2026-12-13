import { defineConfig } from 'vitest/config'

// Starting the in-memory Postgres can take 15 to 20 seconds on a cold laptop, more than Vitest's default 10.
export default defineConfig({
  test: { hookTimeout: 60_000, testTimeout: 30_000 },
})
