import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { createItem, deleteItem, updateItem } from "@/modules/inventory";
import type { InventoryItemType } from "@/modules/inventory";

async function requireAuth() {
  const sb = await getSupabaseServerClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  return user;
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { type, data } = await req.json() as { type: InventoryItemType; data: Record<string, unknown> };
  try {
    const result = await createItem(type, { ...data, created_by: user.id });
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { type, id, data } = await req.json() as { type: InventoryItemType; id: string; data: unknown };
  try {
    const result = await updateItem(type, id, data);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { type, id } = await req.json() as { type: InventoryItemType; id: string };
  try {
    await deleteItem(type, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
