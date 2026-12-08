import type { Page } from '@playwright/test'

/** 공고 2.6.11항 점검 코드의 표지 목록(공고 그대로) */
export const ALL = [
  'login-email', 'login-password', 'login-submit', 'login-github', 'logout', 'contest-title',
  'contest-starts',
  'contest-ends', 'contest-save', 'contest-new', 'question-body', 'question-choice-1',
  'question-choice-2', 'question-choice-3',
  'question-choice-4', 'question-correct', 'question-save', 'source-text', 'source-save', 'ai-draft',
  'question-criterion',
  'question-evidence', 'question-evidence-source', 'question-approve', 'contest-link', 'start-attempt',
  'attempt-question',
  'answer-choice', 'leave-count', 'submit-answers', 'result', 'my-answers', 'my-score', 'my-answer-row',
  'my-choice',
  'correct-choice', 'my-answers-link', 'leaderboard-row', 'rank', 'name', 'score', 'elapsed',
  'leaderboard-link', 'build-sha', 'submitter',
] // prettier-ignore

/** 공고의 점검 코드와 같은 계산: ①은 목록에 있고 화면에 있는 표지, ②는 화면에 있지만 목록에 없는 표지 */
export async function checkTestids(page: Page): Promise<{ ok: string[]; bad: string[] }> {
  return page.evaluate((all) => {
    const here = [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid') ?? ''))]
    return { ok: all.filter((t) => here.includes(t)), bad: here.filter((t) => !all.includes(t)) }
  }, ALL)
}
