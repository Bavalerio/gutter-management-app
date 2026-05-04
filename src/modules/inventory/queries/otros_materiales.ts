import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { OtroMaterial, CreateOtroMaterialInput } from "../types";

export async function fetchOtrosMateriales(): Promise<OtroMaterial[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("otros_materiales").select("*").order("descripcion");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createOtroMaterial(input: CreateOtroMaterialInput): Promise<OtroMaterial> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("otros_materiales").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateOtroMaterial(id: string, input: Partial<CreateOtroMaterialInput>): Promise<OtroMaterial> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("otros_materiales").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteOtroMaterial(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("otros_materiales").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
