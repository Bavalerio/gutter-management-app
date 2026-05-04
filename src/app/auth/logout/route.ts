import { getSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function POST() {
  const sb = await getSupabaseServerClient();
  await sb.auth.signOut();
  redirect("/login");
}
