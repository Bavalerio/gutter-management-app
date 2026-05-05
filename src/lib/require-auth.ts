import { auth } from "@clerk/nextjs/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export interface AuthUser {
  id: string;
  role: "admin" | "operario";
}

export async function requireAuth(): Promise<AuthUser | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const sb = getSupabaseAdminClient();
  await sb.from("profiles").upsert(
    { id: userId },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const { data: profile } = await sb
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  return {
    id: userId,
    role: (profile?.role as "admin" | "operario") ?? "operario",
  };
}

export async function requireAdmin(): Promise<AuthUser | null> {
  const user = await requireAuth();
  if (!user || user.role !== "admin") return null;
  return user;
}
