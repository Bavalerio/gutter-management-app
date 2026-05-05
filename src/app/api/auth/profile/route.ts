import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { updateProfile } from "@/modules/auth";
import type { Pais } from "@/modules/auth";

export async function PATCH(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json() as { full_name?: string; pais_default?: Pais };

  try {
    const patch: { full_name?: string; pais_default?: Pais } = {};
    if (body.full_name !== undefined) patch.full_name = body.full_name.trim() || null as unknown as string;
    if (body.pais_default !== undefined) patch.pais_default = body.pais_default;
    if (Object.keys(patch).length > 0) await updateProfile(userId, patch);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
