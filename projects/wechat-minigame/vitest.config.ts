import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      three: new URL('./vendor/three/build/three.module.js', import.meta.url).pathname,
    },
  },
});
