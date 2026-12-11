import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

// vite-tsconfig-paths est le 3e des 4 points de cablage de l'alias @/ (rule imports.md) :
// sans lui, Vitest ne resout pas les imports en @/ des tests ni des vi.mock.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
