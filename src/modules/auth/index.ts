import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export type UserRole = "admin" | "operario";
export type Pais = "CR" | "PA";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  pais_default: Pais;
}

export async function requireSession() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return userId;
}

export async function getCurrentUser(): Promise<UserProfile> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const clerkUser = await currentUser();
  const email = clerkUser?.emailAddresses[0]?.emailAddress ?? "";

  const sb = getSupabaseAdminClient();
  await sb.from("profiles").upsert(
    { id: userId },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const { data: profile } = await sb
    .from("profiles")
    .select("full_name, role, pais_default")
    .eq("id", userId)
    .single();

  return {
    id: userId,
    email,
    full_name: profile?.full_name ?? null,
    role: (profile?.role as UserRole) ?? "operario",
    pais_default: (profile?.pais_default as Pais) ?? "CR",
  };
}

export async function updateProfile(userId: string, data: { full_name?: string; pais_default?: Pais }) {
  const sb = getSupabaseAdminClient();
  const { error } = await sb.from("profiles").update(data).eq("id", userId);
  if (error) throw new Error(error.message);
}
