import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Cono, CreateConoInput } from "../types";

export async function fetchConos(): Promise<Cono[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("conos").select("*").order("longitud");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createCono(input: CreateConoInput): Promise<Cono> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("conos").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateCono(id: string, input: Partial<CreateConoInput>): Promise<Cono> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("conos").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteCono(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("conos").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
