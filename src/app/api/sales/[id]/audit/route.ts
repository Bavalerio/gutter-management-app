import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getAuditLog } from "@/modules/sales";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  try {
    const log = await getAuditLog(id);
    return NextResponse.json(log);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
