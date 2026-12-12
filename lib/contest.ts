import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Contest = { id: string; setter_id: string; title: string; starts_at: string; ends_at: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 대회 한 개. qz_contests는 누구나 읽을 수 있다(설계 3.3절). 없거나 주소가 틀리면 null.
export async function getContest(id: string): Promise<Contest | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("qz_contests")
    .select("id, setter_id, title, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();
  return (data as Contest | null) ?? null;
}
