import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Canoa, CreateCanoaInput } from "../types";

export async function fetchCanoas(): Promise<Canoa[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("canoas").select("*").order("calibre");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createCanoa(input: CreateCanoaInput): Promise<Canoa> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("canoas").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateCanoa(id: string, input: Partial<CreateCanoaInput>): Promise<Canoa> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("canoas").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteCanoa(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("canoas").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
