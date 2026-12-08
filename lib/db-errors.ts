/**
 * DB 오류를 화면의 「막힘: …」 글로 바꾼다(DESIGN 4.8절, R-41, S-10).
 * 결과 글에는 원래 메시지를 넣지 않는다. 원문은 서버 로그에만 남긴다.
 */

export type ActionResult = { result?: string; ok?: boolean }

type DbError = { code?: string; message?: string; details?: string } | null | undefined

const QZ: Record<string, string> = {
  QZ_LOGIN: '로그인이 필요합니다',
  QZ_BAD_ROLE: '역할은 출제자나 응시자만 고를 수 있습니다',
  QZ_BAD_NAME: '표시 이름은 1~30자여야 합니다',
  QZ_ROLE_SET: '역할은 이미 정해져 바꿀 수 없습니다',
  QZ_NOT_SETTER: '출제자만 할 수 있습니다',
  QZ_NOT_PLAYER: '응시자만 응시할 수 있습니다',
  QZ_NOT_OWNER: '이 대회의 출제자만 할 수 있습니다',
  QZ_NO_CONTEST: '대회를 찾을 수 없습니다',
  QZ_OWN_CONTEST: '자기가 만든 대회에는 응시할 수 없습니다',
  QZ_START_IN_PAST: '시작 시각은 지금 이후여야 합니다',
  QZ_STARTED: '대회가 시작되어 바꿀 수 없습니다',
  QZ_IMMUTABLE: '바꿀 수 없는 값입니다',
  QZ_ALREADY_APPROVED: '이미 승인한 문항입니다',
  QZ_NOT_APPROVED: '승인하지 않은 문항입니다',
  QZ_APPROVED_LOCKED: '승인한 문항은 승인을 취소한 뒤 고칠 수 있습니다',
  QZ_BLANK_CHOICE: '빈 선택지가 있습니다',
  QZ_DUP_CHOICE: '선택지 4개가 서로 달라야 합니다',
  QZ_NO_EVIDENCE: '근거 문장을 넣어야 합니다',
  QZ_NO_EVIDENCE_SOURCE: '근거의 출처를 넣어야 합니다',
  QZ_NO_CRITERION: '최상급 표현이 있어 판단 기준을 넣어야 합니다',
  QZ_EVIDENCE_NOT_IN_SOURCE: '근거 문장이 저장한 자료에 없습니다',
  QZ_SOURCE_BREAKS_EVIDENCE: '승인한 문항의 근거 문장이 새 자료에 없습니다',
  QZ_AI_QUOTA: 'AI 초안은 10분에 5번까지 만들 수 있습니다',
  QZ_NOT_STARTED: '아직 응시 기간이 아닙니다',
  QZ_ENDED: '응시 기간이 끝났습니다',
  QZ_ALREADY_ATTEMPTED: '이미 응시한 대회입니다',
  QZ_BAD_QUESTION_COUNT: '승인 문항이 5~20개일 때만 응시할 수 있습니다',
  QZ_NO_ATTEMPT: '응시 기록이 없습니다',
  QZ_ALREADY_SUBMITTED: '이미 냈습니다',
  QZ_NOT_SUBMITTED: '아직 내지 않았습니다',
  QZ_BAD_ANSWERS: '답안 형식이 맞지 않습니다',
}

// 제약 이름(db/migrations/0001_tables.sql) → 문구
const CONSTRAINTS: Record<string, string> = {
  qz_profiles_display_name_chk: '표시 이름은 1~30자여야 합니다',
  qz_profiles_role_chk: '역할은 출제자나 응시자만 고를 수 있습니다',
  qz_contests_title_chk: '대회 제목은 1~100자여야 합니다',
  qz_contests_length_chk: '대회 길이는 6분 이상 24시간 이하여야 합니다',
  qz_contest_sources_body_chk: '자료는 20000자 이하여야 합니다',
  qz_questions_body_chk: '문항 본문은 1~1000자여야 합니다',
  qz_questions_choices_chk: '선택지는 4개이고 각각 200자 이하여야 합니다',
  qz_questions_correct_choice_chk: '정답은 1~4번 가운데 하나여야 합니다',
  qz_questions_criterion_chk: '판단 기준은 500자 이하여야 합니다',
  qz_questions_evidence_chk: '근거 문장은 1000자 이하여야 합니다',
  qz_questions_evidence_source_chk: '근거의 출처는 300자 이하여야 합니다',
  qz_questions_origin_chk: '문항 출처 값이 올바르지 않습니다',
}

const UNKNOWN = '요청을 처리하지 못했습니다'

export function toBlocked(err: DbError): string {
  const code = err?.code
  const message = err?.message ?? ''
  if (code === 'P0001' && QZ[message]) return `막힘: ${QZ[message]}`
  if (code === '42501' || message.includes('row-level security')) return '막힘: 권한이 없습니다'
  if (code === '23514') {
    const text = `${message} ${err?.details ?? ''}`
    const name = Object.keys(CONSTRAINTS).find((n) => text.includes(`"${n}"`))
    return `막힘: ${name ? CONSTRAINTS[name] : '입력값이 규칙에 맞지 않습니다'}`
  }
  if (code === '23502') return '막힘: 꼭 넣어야 하는 값이 비었습니다'
  if (code === '22P02' || code === '22007' || code === '22008') return '막힘: 입력 형식이 맞지 않습니다'
  return `막힘: ${UNKNOWN}`
}
