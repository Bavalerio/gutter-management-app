import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Tornillo, CreateTornilloInput } from "../types";

export async function fetchTornillos(): Promise<Tornillo[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("tornillos").select("*").order("tipo");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createTornillo(input: CreateTornilloInput): Promise<Tornillo> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("tornillos").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateTornillo(id: string, input: Partial<CreateTornilloInput>): Promise<Tornillo> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("tornillos").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteTornillo(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("tornillos").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
