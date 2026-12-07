import { shortSha } from '@/lib/build-info'

export function Footer() {
  return (
    <footer className="site-footer">
      build-sha: <span data-testid="build-sha">{shortSha(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA)}</span>
      {' · '}
      <span data-testid="submitter">1949 송은비</span>
    </footer>
  )
}
