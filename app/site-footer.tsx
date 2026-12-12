// 화면 아래 커밋 번호와 제출자(공고 2.6.9항). 로그인하지 않은 첫 화면에도 보여야 한다.
export const SUBMITTER = "2488 권유진";

export function buildSha(): string {
  const sha = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA;
  return sha ? sha.slice(0, 7) : "local";
}

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-200 px-4 py-3 text-sm text-zinc-500">
      <span>커밋 </span>
      <span data-testid="build-sha">{buildSha()}</span>
      <span> · 제출자 </span>
      <span data-testid="submitter">{SUBMITTER}</span>
    </footer>
  );
}
