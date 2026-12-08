/** qz_setter_questions가 돌려주는 행(DESIGN 4.5절). 그 대회 출제자에게만 보인다. */
export type SetterQuestion = {
  id: string
  body: string
  choices: string[]
  correct_choice: number
  approved: boolean
  criterion: string
  evidence: string
  evidence_source: string
  origin: 'manual' | 'ai'
  created_at: string
}

/** 출제자 화면이 서버에서 받아 그리는 것(자료와 문항). */
export type SetterView = { source: string; questions: SetterQuestion[] }

/**
 * 동작의 결과를 출제자 화면에 알린다. ready가 있으면 그 화면 데이터에서 참이 될 때까지
 * result를 보이지 않는다(서버 동작의 반환값이 갱신된 목록보다 먼저 오기 때문, 공고 2.6.10항).
 */
export type ReportResult = (text?: string, ready?: (v: SetterView) => boolean) => void
