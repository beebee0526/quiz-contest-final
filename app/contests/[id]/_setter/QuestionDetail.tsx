import type { SetterQuestion } from '@/lib/question-types'

/** 카드 안의 문항 내용. 모두 글자로 보이고 입력 칸은 두지 않는다(T-11). */
export function QuestionDetail({ q }: { q: SetterQuestion }) {
  return (
    <>
      <p className="q-body">{q.body}</p>
      <ol className="q-choices">
        {q.choices.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ol>
      <dl className="q-meta">
        <dt>정답</dt>
        <dd>{q.correct_choice}번</dd>
        <dt>판단 기준</dt>
        <dd>{q.criterion || '없음'}</dd>
        <dt>근거</dt>
        <dd>{q.evidence || '없음'}</dd>
        <dt>출처</dt>
        <dd>{q.evidence_source || '없음'}</dd>
        <dt>만든 방법</dt>
        <dd>{q.origin === 'ai' ? 'AI' : '손'}</dd>
      </dl>
    </>
  )
}
