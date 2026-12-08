import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// 시험 설정은 tests/ 안에 둔다(DESIGN 9장, D-12). 뿌리는 저장소 맨 위다.
const root = fileURLToPath(new URL('..', import.meta.url))

export default defineConfig({
  root,
  resolve: { alias: { '@': root, 'server-only': `${root}tests/helpers/server-only-stub.ts` } },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      { extends: true, test: { name: 'repo', include: ['tests/repo/**/*.test.ts'], testTimeout: 60_000 } },
      {
        extends: true,
        test: { name: 'db-fast', include: ['tests/db/fast/**/*.test.ts'], fileParallelism: false, testTimeout: 30_000, hookTimeout: 30_000 },
      },
      {
        extends: true,
        test: { name: 'db-live', include: ['tests/db/live/**/*.test.ts'], fileParallelism: false, testTimeout: 120_000, hookTimeout: 120_000 },
      },
      {
        extends: true,
        test: { name: 'db-slow', include: ['tests/db/slow/**/*.test.ts'], fileParallelism: false, testTimeout: 900_000, hookTimeout: 900_000 },
      },
    ],
  },
})
