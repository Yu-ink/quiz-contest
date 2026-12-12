import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "./lib/supabase/env";

// 세션 갱신(설계 6절의 middleware. Next.js 16에서 이름이 proxy로 바뀜).
// 화면을 그리기 전에 만료된 로그인 토큰을 새로 받아 쿠키에 적는다.
// 권한 판단은 여기서 하지 않는다. 권한은 서버 코드와 DB(RLS, 규칙 함수)가 판단한다.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // 로그인 쿠키가 든 응답을 CDN이 저장해 다른 사람에게 주지 않게 한다
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
