import { NextRequest, NextResponse } from "next/server";
import { agregarLinea } from "@/modules/sales";
import type { AddVentaItemInput } from "@/modules/sales";
import { requireAuth } from "@/lib/require-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id: ventaId } = await params;
  const body = await req.json() as AddVentaItemInput;

  try {
    await agregarLinea(ventaId, body, user.id);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
