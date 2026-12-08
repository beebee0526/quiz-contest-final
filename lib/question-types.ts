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
