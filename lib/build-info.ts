/** 화면 아래 build-sha 값: 커밋 번호 앞 7자리, 없으면 local(공고 2.6.9항, C-14). */
export function shortSha(sha: string | undefined): string {
  return sha ? sha.slice(0, 7) : 'local'
}
