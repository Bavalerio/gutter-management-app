import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { requireAuth } from "@/lib/require-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });

  const sb = getSupabaseAdminClient();
  const { data, error } = await sb
    .from("profiles")
    .select("id, full_name, role, pais_default, created_at")
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });

  const { userId, role } = await req.json() as { userId: string; role: "admin" | "operario" };
  if (!userId || !["admin", "operario"].includes(role)) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const sb = getSupabaseAdminClient();
  const { error } = await sb.from("profiles").update({ role }).eq("id", userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Sync to Clerk publicMetadata so middleware can read role from JWT (no DB call)
  try {
    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(userId, { publicMetadata: { role } });
  } catch (err) {
    console.error("[users PATCH] Clerk metadata sync failed:", err);
    // Non-fatal: Supabase is source of truth, Clerk metadata is a cache
  }

  return NextResponse.json({ ok: true });
}
