export type ContestStatus = '시작 전' | '진행 중' | '끝남'

/** 대회 상태. now는 DB 시각(qz_server_now)이다. 시작 시각에 시작, 종료 시각에 끝난다. */
export function contestStatus(c: { starts_at: string; ends_at: string }, now: Date): ContestStatus {
  const t = now.getTime()
  if (t < Date.parse(c.starts_at)) return '시작 전'
  if (t < Date.parse(c.ends_at)) return '진행 중'
  return '끝남'
}
