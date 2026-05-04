import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Gets the authenticated user and ensures their profile row exists.
 * Returns null if not authenticated.
 */
export async function requireAuth() {
  const sb = await getSupabaseServerClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  // Ensure profile exists (guard against missing trigger on first login)
  await sb.from("profiles").upsert(
    { id: user.id },
    { onConflict: "id", ignoreDuplicates: true }
  );

  return user;
}
