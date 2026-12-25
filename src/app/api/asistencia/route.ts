import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { fetchEmpleados, fetchWeekAttendance, upsertAsistencia } from "@/modules/personal";
import { apiError, errorResponse } from "@/lib/api-error";

// GET /api/asistencia?week=YYYY-MM-DD (Monday of the week)
export async function GET(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);
  if (user.role !== "admin") return apiError("ADMIN_REQUIRED", 403);

  const week = req.nextUrl.searchParams.get("week");
  if (!week) return apiError("WEEK_REQUIRED", 400);

  try {
    const [empleados, records] = await Promise.all([
      fetchEmpleados(),
      fetchWeekAttendance(week),
    ]);
    return NextResponse.json({ empleados, records, weekStart: week });
  } catch (e) {
    return errorResponse(e, 500);
  }
}

// POST /api/asistencia — set attendance value for a day
// valor: 0 = absent, 0.5 = half day, 1 = full day
export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);
  if (user.role !== "admin") return apiError("ADMIN_REQUIRED", 403);

  const { personal_id, fecha, valor } = await req.json() as {
    personal_id: string;
    fecha: string;
    valor: number;
  };

  if (![0, 0.5, 1].includes(valor)) {
    return apiError("INVALID_ATTENDANCE_VALUE", 400);
  }

  try {
    const record = await upsertAsistencia(personal_id, fecha, valor, user.id);
    return NextResponse.json(record);
  } catch (e) {
    return errorResponse(e, 400);
  }
}
