// 첫 화면: 대회 목록(4단계에서 채움, docs/PLAN.md 4.1)
export default function Home() {
  return (
    <main>
      <h1 className="text-2xl font-bold">공정한 퀴즈 대회</h1>
      <p className="mt-2 text-zinc-600">대회 목록은 DB를 연결한 뒤 이곳에 보입니다.</p>
    </main>
  );
}
