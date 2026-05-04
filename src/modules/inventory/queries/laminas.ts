import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Lamina, CreateLaminaInput } from "../types";

export async function fetchLaminas(): Promise<Lamina[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb
    .from("laminas")
    .select("*")
    .order("tipo_calibre");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchLaminaById(id: string): Promise<Lamina | null> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("laminas").select("*").eq("id", id).single();
  if (error) return null;
  return data;
}

export async function createLamina(input: CreateLaminaInput): Promise<Lamina> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("laminas").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateLamina(id: string, input: Partial<CreateLaminaInput>): Promise<Lamina> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("laminas").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteLamina(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("laminas").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
