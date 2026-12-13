import "server-only";
import { createClient } from "@/lib/supabase/server";

// setter_id는 로그인한 사용자에게만 채운다. 외부인(anon)은 qz_contests의 setter_id 열을 읽을 권한이 없다(설계 3.3절 「결정」).
export type Contest = { id: string; setter_id: string | null; title: string; starts_at: string; ends_at: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 대회 한 개. 없거나 주소가 틀리면 null.
// 외부인은 setter_id를 뺀 열만 묻는다(열 단위 SELECT 권한). 로그인한 사용자는 출제자 본인 확인에 setter_id까지 묻는다.
export async function getContest(id: string): Promise<Contest | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const loggedIn = typeof auth?.claims?.sub === "string";
  const columns: string = loggedIn ? "id, setter_id, title, starts_at, ends_at" : "id, title, starts_at, ends_at";
  const { data } = await supabase.from("qz_contests").select(columns).eq("id", id).maybeSingle();
  if (!data) return null;
  return { setter_id: null, ...(data as unknown as Omit<Contest, "setter_id"> & { setter_id?: string }) };
}
