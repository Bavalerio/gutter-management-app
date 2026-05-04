import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Bajante, CreateBajanteInput } from "../types";

export async function fetchBajantes(): Promise<Bajante[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("bajantes").select("*").order("tipo");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createBajante(input: CreateBajanteInput): Promise<Bajante> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("bajantes").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateBajante(id: string, input: Partial<CreateBajanteInput>): Promise<Bajante> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("bajantes").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteBajante(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("bajantes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
