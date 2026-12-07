import { describe, expect, test } from 'vitest'
import { shortSha } from '@/lib/build-info'

describe('shortSha(build-sha 값)', () => {
  test('커밋 번호의 앞 7자리를 돌려준다', () => {
    expect(shortSha('a1b2c3d4e5f60718293a4b5c6d7e8f9012345678')).toBe('a1b2c3d')
  })

  test('값이 없으면 local을 돌려준다(C-14)', () => {
    expect(shortSha(undefined)).toBe('local')
    expect(shortSha('')).toBe('local')
  })
})
