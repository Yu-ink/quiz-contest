import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "./env";

// 서버 컴포넌트, Server Action, Route Handler에서 쓰는 클라이언트.
// publishable 키 + 쿠키에 든 사용자 로그인 토큰으로 접속한다(설계 1절 7장 방식).
// 그래서 DB에서는 그 사용자(authenticated) 또는 외부인(anon)으로 보이고, RLS와 함수 권한이 그대로 걸린다.
// 요청마다 새로 만든다(@supabase/ssr: 한 클라이언트를 여러 요청에 쓰지 않음).
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // 서버 컴포넌트를 그리는 중에는 쿠키를 쓸 수 없다. 토큰 갱신은 proxy.ts가 맡는다.
        }
      },
    },
  });
}

export type Profile = { display_name: string; role: "setter" | "player" };

// 지금 로그인한 사용자와 그 프로필. 프로필은 RLS(qz_profiles_select_own)로 본인 행만 읽힌다.
export async function getMe(): Promise<{ userId: string | null; profile: Profile | null }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  if (!userId) return { userId: null, profile: null };
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("display_name, role")
    .eq("user_id", userId)
    .maybeSingle();
  return { userId, profile: (profile as Profile | null) ?? null };
}

// DB 함수가 낸 「막힘: …」만 그대로 보이고, 그 밖의 DB 오류 원문은 감춘다(설계 4.1절).
export function blockedMessage(message: string | undefined, fallback: string): string {
  if (message && message.startsWith("막힘: ")) return message;
  return fallback;
}
