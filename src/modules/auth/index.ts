import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { cache } from "react";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export type UserRole = "admin" | "member";
export type Pais = "CR" | "PA";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  pais_default: Pais;
}

// Cached per-request: multiple server components in the same render tree
// share one Supabase call instead of each making their own.
const getProfileFromDB = cache(async (userId: string) => {
  const sb = getSupabaseAdminClient();
  const { data } = await sb
    .from("profiles")
    .select("full_name, role, pais_default")
    .eq("id", userId)
    .single();

  if (!data) {
    // First login — create the row. Ignore if a race already created it.
    try { await sb.from("profiles").insert({ id: userId }); } catch { /* race — row already exists */ }
    return { full_name: null, role: "member" as UserRole, pais_default: "CR" as Pais };
  }
  return data;
});

export async function getCurrentUser(): Promise<UserProfile> {
  const { userId, sessionClaims } = await auth();
  if (!userId) redirect("/sign-in");

  // Role from Clerk publicMetadata — available from the JWT, zero extra network call.
  // Only trust the value if it matches a currently valid role; stale JWTs may still
  // carry the old "operario" string, in which case we fall back to Supabase.
  const rawClerkRole = (sessionClaims?.publicMetadata as { role?: string } | null)?.role;
  const clerkRole: UserRole | undefined =
    rawClerkRole === "admin" || rawClerkRole === "member" ? rawClerkRole : undefined;

  // One Supabase call, deduped within the request by React cache().
  const profile = await getProfileFromDB(userId);

  return {
    id: userId,
    // email is in Clerk's default JWT claims
    email: (sessionClaims as Record<string, unknown>)?.email as string ?? "",
    full_name: profile.full_name ?? null,
    role: clerkRole ?? (profile.role as UserRole) ?? "member",
    pais_default: (profile.pais_default as Pais) ?? "CR",
  };
}

export async function updateProfile(
  userId: string,
  data: { full_name?: string; pais_default?: Pais },
) {
  const sb = getSupabaseAdminClient();
  const { error } = await sb.from("profiles").update(data).eq("id", userId);
  if (error) throw new Error(error.message);
}
