import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

// 무늬 글은 조각을 이어 붙여 만든다. 그대로 쓰면 이 파일 자체가 훅에 걸린다(PLAN 과제 1.2).
const SB_SECRET = 'sb_' + 'secret_' + 'x'.repeat(24)
const OR_KEY = 'sk-or-' + 'v1-' + 'a'.repeat(40)
const DB_URL = 'postgresql' + '://' + 'postgres:' + 'pw' + '@db.example.com:5432/postgres'
const OR_LINE = 'OPENROUTER_API_KEY' + '=' + 'abc123'
const OR_EMPTY = 'OPENROUTER_API_KEY' + '='
const JWT = 'ey' + 'J' + 'a'.repeat(20) + '.ey' + 'J' + 'b'.repeat(20) + '.' + 'c'.repeat(20)

const hook = path.resolve(__dirname, '..', '..', '.githooks', 'pre-commit')
let repo = ''
let n = 0

function git(...args: string[]) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' })
}

/** 파일 하나를 스테이지하고 커밋해 본다. 커밋이 되면 true. */
function tryCommit(content: string, name = `f${++n}.txt`): boolean {
  writeFileSync(path.join(repo, name), content + '\n')
  git('add', name)
  const r = spawnSync('git', ['commit', '-q', '-m', name], { cwd: repo, encoding: 'utf8' })
  // 커밋이 하나도 없는 저장소에서도 되도록 reset 대신 rm --cached로 스테이지를 되돌린다
  if (r.status !== 0) git('rm', '-q', '--cached', '--', name)
  return r.status === 0
}

beforeAll(() => {
  repo = mkdtempSync(path.join(tmpdir(), 'qz-hook-'))
  git('init', '-q')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'hook test')
  git('config', 'commit.gpgsign', 'false')
  mkdirSync(path.join(repo, '.githooks'))
  copyFileSync(hook, path.join(repo, '.githooks', 'pre-commit'))
  git('config', 'core.hooksPath', '.githooks')
})

afterAll(() => {
  if (repo) rmSync(repo, { recursive: true, force: true })
})

describe('.githooks/pre-commit(R-53, S-05)', () => {
  test('Supabase secret 키 모양이 있으면 커밋 실패', () => {
    expect(tryCommit(`key = "${SB_SECRET}"`)).toBe(false)
  })

  test('오픈라우터 키 모양이 있으면 커밋 실패', () => {
    expect(tryCommit(`const k = '${OR_KEY}'`)).toBe(false)
  })

  test('아이디와 비밀번호가 든 DB 주소가 있으면 커밋 실패', () => {
    expect(tryCommit(`DATABASE_URL=${DB_URL}`)).toBe(false)
  })

  test('오픈라우터 키 이름 뒤에 값이 있는 줄이 있으면 커밋 실패', () => {
    expect(tryCommit(OR_LINE, '.env.example')).toBe(false)
  })

  test('옛 secret 키(JWT) 모양이 있으면 커밋 실패', () => {
    expect(tryCommit(`service key: ${JWT}`)).toBe(false)
  })

  test('오픈라우터 키 이름만 있고 값이 빈 줄은 통과', () => {
    expect(tryCommit(OR_EMPTY, '.env.example')).toBe(true)
  })

  test('무늬 이름만 적은 문서 줄은 통과', () => {
    expect(tryCommit('찾는 무늬: `sb_secret_`, `sk-or-v1-`, `postgres://`, service_role', 'note.md')).toBe(true)
  })

  test('평범한 파일은 커밋 성공', () => {
    expect(tryCommit('hello')).toBe(true)
  })
})
