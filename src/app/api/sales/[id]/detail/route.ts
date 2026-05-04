import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSaleById } from "@/modules/sales";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const venta = await getSaleById(id);
  if (!venta) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  return NextResponse.json(venta);
}
