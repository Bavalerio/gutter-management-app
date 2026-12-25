import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getAuditLog } from "@/modules/sales";
import { apiError, errorResponse } from "@/lib/api-error";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { userId } = await auth();
  if (!userId) return apiError("UNAUTHORIZED", 401);

  const { id } = await params;
  try {
    const log = await getAuditLog(id);
    return NextResponse.json(log);
  } catch (e) {
    return errorResponse(e, 500);
  }
}
