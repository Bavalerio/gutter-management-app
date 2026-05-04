import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { updateProfile, markPasswordChanged } from "@/modules/auth";
import type { Pais } from "@/modules/auth";

async function requireAuth() {
  const sb = await getSupabaseServerClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

export async function PATCH(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json() as {
    full_name?: string;
    pais_default?: Pais;
    password_changed?: boolean;
  };

  try {
    if (body.password_changed) {
      await markPasswordChanged(user.id);
    } else {
      const patch: { full_name?: string; pais_default?: Pais } = {};
      if (body.full_name !== undefined) patch.full_name = body.full_name.trim() || null as unknown as string;
      if (body.pais_default !== undefined) patch.pais_default = body.pais_default;
      if (Object.keys(patch).length > 0) await updateProfile(user.id, patch);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
