import { NextRequest, NextResponse } from "next/server";
import { z, type ZodError, type ZodType } from "zod";
import { fetchAdelantosSemana, createAdelanto, updateAdelanto, deleteAdelanto } from "@/modules/personal";
import {
  adelantosQuerySchema,
  createAdelantoSchema,
  updateAdelantoSchema,
  deleteAdelantoSchema,
} from "@/modules/personal/adelantos-validation";
import {
  AdelantoNoEncontradoError,
  EmpleadoNoEncontradoError,
  MonedaNoCoincideError,
} from "@/modules/personal/adelantos-errors";
import { requireAuth, type AuthUser } from "@/lib/require-auth";
import { apiError, errorResponse } from "@/lib/api-error";

// Salary advances are payroll data: every method is admin-only, like /api/personal
// and the Personal page itself.

type AuthResult = { user: AuthUser; error?: never } | { user?: never; error: NextResponse };

async function requireAdminUser(): Promise<AuthResult> {
  const user = await requireAuth();
  if (!user) return { error: apiError("UNAUTHORIZED", 401) };
  if (user.role !== "admin") return { error: apiError("ADMIN_REQUIRED", 403) };
  return { user };
}

function validationError(err: ZodError): NextResponse {
  return NextResponse.json(
    { error: err.issues[0]?.message ?? "Datos inválidos", details: z.flattenError(err) },
    { status: 400 },
  );
}

type Parsed<S extends ZodType> = { data: z.infer<S>; error?: never } | { data?: never; error: NextResponse };

async function parseBody<S extends ZodType>(req: NextRequest, schema: S): Promise<Parsed<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { error: apiError("INVALID_JSON", 400) };
  }
  const result = schema.safeParse(raw);
  return result.success ? { data: result.data } : { error: validationError(result.error) };
}

/** Map typed domain errors to responses; `null` for anything unexpected. */
function domainError(e: unknown): NextResponse | null {
  if (e instanceof AdelantoNoEncontradoError) return apiError("ADVANCE_NOT_FOUND", 404);
  if (e instanceof EmpleadoNoEncontradoError) return apiError("EMPLOYEE_NOT_FOUND", 404);
  if (e instanceof MonedaNoCoincideError) return apiError("CURRENCY_MISMATCH", 400, { campo: e.campo, recibido: e.recibido, esperado: e.delEmpleado });
  return null;
}

// GET /api/adelantos?week_start=YYYY-MM-DD[&week_end=YYYY-MM-DD][&personal_id=uuid]
export async function GET(req: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const query = adelantosQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!query.success) return validationError(query.error);
  const { week_start, week_end, personal_id } = query.data;

  try {
    const adelantos = await fetchAdelantosSemana(personal_id ? [personal_id] : undefined, week_start, week_end);
    return NextResponse.json({ adelantos, week_start, week_end });
  } catch (e) {
    return errorResponse(e, 500);
  }
}

// POST /api/adelantos — create an advance (+ linked egreso in finanzas)
export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await parseBody(req, createAdelantoSchema);
  if (body.error) return body.error;

  try {
    const result = await createAdelanto({ ...body.data, created_by: auth.user.id });
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    return domainError(e) ?? errorResponse(e, 400);
  }
}

// PUT /api/adelantos — { id, data } ; keeps the linked finanzas row in sync
export async function PUT(req: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await parseBody(req, updateAdelantoSchema);
  if (body.error) return body.error;

  try {
    const result = await updateAdelanto(body.data.id, body.data.data);
    return NextResponse.json(result);
  } catch (e) {
    return domainError(e) ?? errorResponse(e, 400);
  }
}

// DELETE /api/adelantos — { id } ; the linked finanzas row is removed by FK cascade
export async function DELETE(req: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await parseBody(req, deleteAdelantoSchema);
  if (body.error) return body.error;

  try {
    const deleted = await deleteAdelanto(body.data.id);
    if (!deleted) return apiError("ADVANCE_NOT_FOUND", 404);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
