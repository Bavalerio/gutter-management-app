import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Cumbrera, CreateCumbreraInput } from "../types";

export async function fetchCumbreras(): Promise<Cumbrera[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("cumbreras").select("*").order("calibre");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createCumbrera(input: CreateCumbreraInput): Promise<Cumbrera> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("cumbreras").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateCumbrera(id: string, input: Partial<CreateCumbreraInput>): Promise<Cumbrera> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("cumbreras").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteCumbrera(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("cumbreras").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
