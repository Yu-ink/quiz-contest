import LoginForm from "./login-form";

// 로그인 화면(공고 2.6.1항: 로그인 칸은 첫 화면이나 /login)
const ERRORS: Record<string, string> = {
  github: "막힘: 깃허브 로그인에 실패했습니다. 다시 시도해 주세요",
  session: "막힘: 로그인 상태를 확인하지 못했습니다. 다시 로그인해 주세요",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  // 주소에 든 글을 그대로 보이지 않고, 정해 둔 안내만 고른다
  // Object.hasOwn: "constructor"처럼 객체의 기본 속성 이름이 걸리지 않게 한다(증거 E02)
  const initialMessage = typeof error === "string" && Object.hasOwn(ERRORS, error) ? ERRORS[error] : null;

  return (
    <main>
      <h1 className="text-2xl font-bold">로그인</h1>
      <LoginForm initialMessage={initialMessage} />
    </main>
  );
}
