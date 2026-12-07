import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, PUBLISHABLE_KEY, SUPABASE_URL } from './env'

export type AccountKey = 'setter1' | 'setter2' | 'player1' | 'player2' | 'player3' | 'norole1' | 'norole2'
export const ACCOUNT_KEYS: AccountKey[] = ['setter1', 'setter2', 'player1', 'player2', 'player3', 'norole1', 'norole2']

const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

export function anonClient(): SupabaseClient {
  return createClient(SUPABASE_URL(), PUBLISHABLE_KEY(), opts)
}

export type Session = { client: SupabaseClient; userId: string; token: string }
const sessions = new Map<AccountKey, Promise<Session>>()

/** 계정마다 한 번만 로그인해 재사용한다. 비밀번호는 오류 메시지에도 넣지 않는다. */
export function signIn(key: AccountKey): Promise<Session> {
  let s = sessions.get(key)
  if (!s) {
    s = (async () => {
      const up = key.toUpperCase()
      const client = createClient(SUPABASE_URL(), PUBLISHABLE_KEY(), opts)
      const { data, error } = await client.auth.signInWithPassword({
        email: env(`QZ_${up}_EMAIL`),
        password: env(`QZ_${up}_PASSWORD`),
      })
      if (error || !data.session) throw new Error(`${key} 로그인 실패: ${error?.message ?? '세션 없음'}`)
      return { client, userId: data.user.id, token: data.session.access_token }
    })()
    sessions.set(key, s)
    s.catch(() => sessions.delete(key))
  }
  return s
}

export type RestResult = { status: number; json: unknown }

/** PostgREST에 publishable 키로 직접 보낸다(채점자의 직접 요청 흉내). token이 없으면 anon이다. */
export async function rest(
  path: string,
  init: { token?: string; method?: string; body?: unknown; prefer?: string } = {},
): Promise<RestResult> {
  const headers: Record<string, string> = { apikey: PUBLISHABLE_KEY(), 'content-type': 'application/json' }
  if (init.token) headers.authorization = `Bearer ${init.token}`
  if (init.prefer) headers.prefer = init.prefer
  const res = await fetch(`${SUPABASE_URL()}/rest/v1${path}`, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  return { status: res.status, json }
}

/** DB 함수 호출. */
export function rpc(name: string, args: Record<string, unknown> = {}, token?: string): Promise<RestResult> {
  return rest(`/rpc/${name}`, { method: 'POST', body: args, token })
}

/** 막힌 까닭을 한 낱말로: P0001이면 QZ_ 코드, 아니면 Postgres 오류 코드(42501, 23514 …). 성공이면 null. */
export function blockOf(r: RestResult): string | null {
  if (r.status >= 200 && r.status < 300) return null
  const j = (r.json ?? {}) as { code?: string; message?: string }
  if (j.code === 'P0001' && j.message?.startsWith('QZ_')) return j.message
  return j.code ?? `HTTP ${r.status}`
}

/** 제약 위반이면 제약 이름까지 돌려준다(예: 23514 qz_contests_length_chk). */
export function detailOf(r: RestResult): string {
  const j = (r.json ?? {}) as { code?: string; message?: string; details?: string }
  return `${j.code ?? r.status} ${j.message ?? ''} ${j.details ?? ''}`
}

/** 성공이 아니면 상태와 오류를 담아 던진다(준비 단계용). */
export function ok<T = unknown>(r: RestResult, what: string): T {
  if (r.status < 200 || r.status >= 300) throw new Error(`${what} 실패: ${r.status} ${JSON.stringify(r.json)}`)
  return r.json as T
}
