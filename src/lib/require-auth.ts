import { auth } from "@clerk/nextjs/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export async function requireAuth() {
  const { userId } = await auth();
  if (!userId) return null;

  const sb = getSupabaseAdminClient();
  await sb.from("profiles").upsert(
    { id: userId },
    { onConflict: "id", ignoreDuplicates: true }
  );

  return { id: userId };
}
