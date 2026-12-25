import { NextRequest, NextResponse } from "next/server";
import { createSale, getSales } from "@/modules/sales";
import type { CreateVentaInput } from "@/modules/sales";
import { requireAuth } from "@/lib/require-auth";
import { apiError, errorResponse } from "@/lib/api-error";

export async function GET() {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  try {
    const sales = await getSales();
    return NextResponse.json(sales);
  } catch (e) {
    return errorResponse(e, 500);
  }
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const body = await req.json() as Omit<CreateVentaInput, "created_by">;
  try {
    const id = await createSale({ ...body, created_by: user.id });
    return NextResponse.json({ id }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
