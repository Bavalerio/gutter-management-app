import { NextRequest, NextResponse } from "next/server";
import { agregarLinea } from "@/modules/sales";
import type { AddVentaItemInput } from "@/modules/sales";
import { requireAuth } from "@/lib/require-auth";
import { apiError, errorResponse } from "@/lib/api-error";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { id: ventaId } = await params;
  const body = await req.json() as AddVentaItemInput;

  try {
    await agregarLinea(ventaId, body, user.id);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
