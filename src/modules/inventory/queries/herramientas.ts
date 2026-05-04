import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Herramienta, CreateHerramientaInput } from "../types";

export async function fetchHerramientas(): Promise<Herramienta[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("herramientas").select("*").order("nombre");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createHerramienta(input: CreateHerramientaInput): Promise<Herramienta> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("herramientas").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateHerramienta(id: string, input: Partial<CreateHerramientaInput>): Promise<Herramienta> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("herramientas").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteHerramienta(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("herramientas").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
