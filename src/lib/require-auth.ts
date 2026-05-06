import { auth } from "@clerk/nextjs/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export interface AuthUser {
  id: string;
  role: "admin" | "operario";
}

export async function requireAuth(): Promise<AuthUser | null> {
  const { userId, sessionClaims } = await auth();
  if (!userId) return null;

  // Prefer role from Clerk publicMetadata (JWT, no DB call).
  const clerkRole = (sessionClaims?.publicMetadata as { role?: string } | null)?.role;
  if (clerkRole) return { id: userId, role: clerkRole as "admin" | "operario" };

  // Fallback: read from Supabase (existing users before Clerk metadata was synced).
  const sb = getSupabaseAdminClient();
  const { data } = await sb.from("profiles").select("role").eq("id", userId).single();
  return { id: userId, role: (data?.role as "admin" | "operario") ?? "operario" };
}

export async function requireAdmin(): Promise<AuthUser | null> {
  const user = await requireAuth();
  if (!user || user.role !== "admin") return null;
  return user;
}
