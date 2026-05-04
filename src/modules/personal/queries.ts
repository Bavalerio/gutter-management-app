import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Empleado, AsistenciaRecord, CreateEmpleadoInput, UpdateEmpleadoInput } from "./types";

export async function fetchEmpleados(): Promise<Empleado[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb
    .from("personal")
    .select("*")
    .eq("activo", true)
    .order("nombre");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchEmpleadoById(id: string): Promise<Empleado | null> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("personal").select("*").eq("id", id).single();
  if (error) return null;
  return data;
}

export async function createEmpleado(input: CreateEmpleadoInput): Promise<Empleado> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("personal").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateEmpleado(id: string, input: UpdateEmpleadoInput): Promise<Empleado> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("personal").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteEmpleado(id: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.from("personal").update({ activo: false }).eq("id", id);
  if (error) throw new Error(error.message);
}

// Fetch all attendance records for a Mon–Fri week
export async function fetchWeekAttendance(weekStart: string): Promise<AsistenciaRecord[]> {
  const sb = await getSupabaseServerClient();
  const weekEnd = offsetDate(weekStart, 4); // Friday
  const { data, error } = await sb
    .from("asistencia")
    .select("*")
    .gte("fecha", weekStart)
    .lte("fecha", weekEnd);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertAsistencia(
  personalId: string,
  fecha: string,
  presente: boolean,
  createdBy: string,
): Promise<AsistenciaRecord> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb
    .from("asistencia")
    .upsert({ personal_id: personalId, fecha, presente, created_by: createdBy }, { onConflict: "personal_id,fecha" })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// Helper: YYYY-MM-DD + n days
function offsetDate(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
