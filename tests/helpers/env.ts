import { existsSync } from 'node:fs'
import path from 'node:path'

// 시험 값은 .env.test.local에서 읽는다(DESIGN 9.4절). 값은 출력하지 않는다.
const file = path.resolve(__dirname, '..', '..', '.env.test.local')
if (existsSync(file)) process.loadEnvFile(file)

/** 시험 환경 변수를 읽는다. 비어 있으면 이름만 담아 실패한다. */
export function env(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`.env.test.local에 ${name} 값이 없습니다`)
  return v
}

export const SUPABASE_URL = () => env('TEST_SUPABASE_URL')
export const PUBLISHABLE_KEY = () => env('TEST_SUPABASE_PUBLISHABLE_KEY')
