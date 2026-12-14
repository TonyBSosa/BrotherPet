import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts']
  },
  server: {
    host: true,
    port: 5173,
    fs: {
      // Keep Vite's built-in exclusions and block local diagnostics and clips.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/recordings/**', '**/output/**']
    }
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: 'index.html',
        tecnologia: 'tecnologia.html'
      }
    }
  }
});
