import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type UserRole = "admin" | "operario";
export type Pais = "CR" | "PA";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  pais_default: Pais;
  last_password_change: string | null;
}

export async function getSession() {
  const supabase = await getSupabaseServerClient();
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function getCurrentUser(): Promise<UserProfile> {
  const supabase = await getSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, pais_default, last_password_change")
    .eq("id", user.id)
    .single();

  return {
    id: user.id,
    email: user.email ?? "",
    full_name: profile?.full_name ?? null,
    role: profile?.role ?? "operario",
    pais_default: profile?.pais_default ?? "CR",
    last_password_change: profile?.last_password_change ?? null,
  };
}

export async function updateProfile(userId: string, data: { full_name?: string; pais_default?: Pais }) {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("profiles").update(data).eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function markPasswordChanged(userId: string) {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({ last_password_change: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function signOut() {
  const supabase = await getSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
