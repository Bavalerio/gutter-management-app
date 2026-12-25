import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSaleById } from "@/modules/sales";
import { apiError } from "@/lib/api-error";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { userId } = await auth();
  if (!userId) return apiError("UNAUTHORIZED", 401);

  const { id } = await params;
  const venta = await getSaleById(id);
  if (!venta) return apiError("NOT_FOUND", 404);
  return NextResponse.json(venta);
}
