import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { expect, test } from 'vitest'

// DESIGN 4장: 앱은 select('*')를 쓰지 않는다(REVIEW-1 security-reviewer 지적). 필요한 열만 읽는다.
const root = path.resolve(__dirname, '..', '..')

test("app/, lib/, proxy.ts에 select('*')나 select()가 없다", () => {
  // git grep: 찾으면 0, 없으면 1
  const r = spawnSync('git', ['grep', '-n', '-E', String.raw`\.select\(\s*(['"\x60]\s*\*\s*['"\x60])?\s*\)`, '--', 'app', 'lib', 'proxy.ts'], {
    cwd: root,
    encoding: 'utf8',
  })
  expect(r.status, r.stderr).not.toBe(128)
  expect(r.stdout.trim().split('\n').filter(Boolean)).toEqual([])
})
