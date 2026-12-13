// 로그인 뒤 돌아갈 곳(next)은 앱 안 경로만 받는다(설계 4.1절 열린 리디렉션, 시험 H23).
// 1) "/"로 시작하지 않거나, 제어 문자(탭·줄바꿈 등)나 "\"가 들어 있으면 "/"로 바꾼다.
//    URL 해석은 탭·줄바꿈을 지우므로 "/\t/evil.com"이 "//evil.com"이 된다(증거 E02).
// 2) 해석한 주소의 origin이 이 앱과 다르면 "/"로 바꾼다.
// 3) 돌려줄 값도 다시 검사한다. 해석하면 "."·".."가 지워져 "/.//evil.com"이 "//evil.com"이 되고,
//    부르는 쪽이 이것을 다시 해석하면 다른 도메인이 된다(증거 E10). "//"로 시작하거나
//    다시 해석해 다른 origin이 되면 "/"로 바꾼다.
export function safeNext(value: string | null, origin: string): string {
  if (!value || !value.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(value)) return "/";
  try {
    const u = new URL(value, origin);
    if (u.origin !== origin) return "/";
    const out = u.pathname + u.search + u.hash;
    if (out.startsWith("//") || new URL(out, origin).origin !== origin) return "/";
    return out;
  } catch {
    return "/";
  }
}
