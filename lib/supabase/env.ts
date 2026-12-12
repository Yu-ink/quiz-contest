// Supabase 접속 값. 공개되어도 되는 두 값(주소, publishable 키)만 쓴다(설계 1절, 2절).
// secret 키와 DATABASE_URL은 이 앱에서 읽지 않는다. 그래서 모든 DB 요청에 RLS와 규칙 함수가 걸린다.
export function supabaseUrl(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!v) throw new Error("NEXT_PUBLIC_SUPABASE_URL이 없습니다");
  return v;
}

export function supabasePublishableKey(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!v) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 없습니다");
  return v;
}
