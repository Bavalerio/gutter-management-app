import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { fetchClientes, createCliente } from "@/modules/clientes";
import { apiError, errorResponse } from "@/lib/api-error";
import { normalizeEmail } from "@/modules/clientes/validation";

export async function GET(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const clientes = await fetchClientes(q);
  return NextResponse.json(clientes);
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const body = await req.json();
  const { nombre, telefono, email, pais, id_tipo, id_numero, notas } = body;

  if (!nombre?.trim()) {
    return apiError("NAME_REQUIRED", 400);
  }
  if (!pais || !["CR", "PA"].includes(pais)) {
    return apiError("INVALID_COUNTRY", 400);
  }

  try {
    const cliente = await createCliente({
      nombre: nombre.trim(), telefono, email: normalizeEmail(email) ?? undefined, pais, id_tipo, id_numero, notas,
      created_by: user.id,
    });
    return NextResponse.json(cliente, { status: 201 });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
