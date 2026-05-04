import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Duretane, CreateDuretaneInput } from "../types";

export async function fetchDuretanes(): Promise<Duretane[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("duretanes").select("*").order("tipo");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createDuretane(input: CreateDuretaneInput): Promise<Duretane> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("duretanes").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateDuretane(id: string, input: Partial<CreateDuretaneInput>): Promise<Duretane> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("duretanes").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteDuretane(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("duretanes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
