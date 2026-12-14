import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts']
  },
  server: {
    host: true,
    port: 5173
  },
  build: {
    target: 'es2022'
  }
});
