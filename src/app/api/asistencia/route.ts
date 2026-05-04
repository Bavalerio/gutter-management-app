import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { fetchEmpleados, fetchWeekAttendance, upsertAsistencia } from "@/modules/personal";

async function requireAuth() {
  const sb = await getSupabaseServerClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

// GET /api/asistencia?week=YYYY-MM-DD (Monday of the week)
export async function GET(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const week = req.nextUrl.searchParams.get("week");
  if (!week) return NextResponse.json({ error: "Parámetro 'week' requerido" }, { status: 400 });

  try {
    const [empleados, records] = await Promise.all([
      fetchEmpleados(),
      fetchWeekAttendance(week),
    ]);
    return NextResponse.json({ empleados, records, weekStart: week });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// POST /api/asistencia — toggle a day for an employee
export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { personal_id, fecha, presente } = await req.json() as {
    personal_id: string;
    fecha: string;
    presente: boolean;
  };

  try {
    const record = await upsertAsistencia(personal_id, fecha, presente, user.id);
    return NextResponse.json(record);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
