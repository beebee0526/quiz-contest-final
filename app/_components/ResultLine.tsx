/** 마지막 동작의 결과(DESIGN 5.1절). 글이 있을 때만 그리고, 화면마다 하나만 쓴다. */
export function ResultLine({ text }: { text?: string }) {
  if (!text) return null
  return (
    <p data-testid="result" role="status" className="result">
      {text}
    </p>
  )
}
