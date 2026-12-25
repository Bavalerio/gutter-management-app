import { NextRequest, NextResponse } from "next/server";
import { createItem, deleteItem, updateItem } from "@/modules/inventory";
import type { InventoryItemType } from "@/modules/inventory";
import { requireAuth } from "@/lib/require-auth";
import { apiError, errorResponse } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { type, data } = await req.json() as { type: InventoryItemType; data: Record<string, unknown> };
  try {
    const result = await createItem(type, { ...data, created_by: user.id });
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    return errorResponse(e, 400);
  }
}

export async function PUT(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { type, id, data } = await req.json() as { type: InventoryItemType; id: string; data: unknown };
  try {
    const result = await updateItem(type, id, { ...(data as Record<string, unknown>), updated_by: user.id });
    return NextResponse.json(result);
  } catch (e) {
    return errorResponse(e, 400);
  }
}

export async function DELETE(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { type, id } = await req.json() as { type: InventoryItemType; id: string };
  try {
    await deleteItem(type, id, user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
