import { NextRequest, NextResponse } from "next/server";
import { createEmpleado, updateEmpleado, deleteEmpleado } from "@/modules/personal";
import type { CreateEmpleadoInput } from "@/modules/personal";
import { requireAuth } from "@/lib/require-auth";

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });

  const body = await req.json() as Omit<CreateEmpleadoInput, "created_by">;
  try {
    const result = await createEmpleado({ ...body, created_by: user.id });
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });

  const { id, data } = await req.json() as { id: string; data: Record<string, unknown> };
  try {
    const result = await updateEmpleado(id, data);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });

  const { id } = await req.json() as { id: string };
  try {
    await deleteEmpleado(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
