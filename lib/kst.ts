/**
 * 한국 시각 읽기와 보이기(DESIGN 7장, T-07, C-13).
 * 시간대 없는 글을 Date로 바꾸지 않는다. 서버 시간대(UTC)로 읽히기 때문이다.
 */

export class KstInputError extends Error {
  constructor() {
    super('막힘: 시각 형식이 맞지 않습니다')
    this.name = 'KstInputError'
  }
}

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/

/** 시각 칸의 글을 DB에 보낼 `YYYY-MM-DDTHH:MM:SS+09:00`(또는 받은 시간대) 글로 바꾼다. */
export function parseKstInput(s: string): string {
  const m = PATTERN.exec(s.trim())
  if (!m) throw new KstInputError()
  const [, y, mo, d, h, mi, sec = '00', zone] = m
  const [Y, M, D, H, I, S] = [y, mo, d, h, mi, sec].map(Number)
  if (H > 23 || I > 59 || S > 59) throw new KstInputError()
  const date = new Date(Date.UTC(Y, M - 1, D))
  if (date.getUTCFullYear() !== Y || date.getUTCMonth() !== M - 1 || date.getUTCDate() !== D) throw new KstInputError()
  if (zone && zone !== 'Z') {
    const [zh, zm] = zone.slice(1).split(':').map(Number)
    if (zh > 14 || zm > 59) throw new KstInputError()
  }
  return `${y}-${mo}-${d}T${h}:${mi}:${sec}${zone ?? '+09:00'}`
}

const FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** DB 시각을 한국 시각 `2026-12-15 09:00`으로 보인다. */
export function formatKst(iso: string): string {
  const parts = Object.fromEntries(FORMAT.formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}
