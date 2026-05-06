import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { fetchEmpleados, fetchWeekAttendance, upsertAsistencia } from "@/modules/personal";

// GET /api/asistencia?week=YYYY-MM-DD (Monday of the week)
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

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

// POST /api/asistencia — set attendance value for a day
// valor: 0 = absent, 0.5 = half day, 1 = full day
export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { personal_id, fecha, valor } = await req.json() as {
    personal_id: string;
    fecha: string;
    valor: number;
  };

  if (![0, 0.5, 1].includes(valor)) {
    return NextResponse.json({ error: "valor debe ser 0, 0.5 o 1" }, { status: 400 });
  }

  try {
    const record = await upsertAsistencia(personal_id, fecha, valor, userId);
    return NextResponse.json(record);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
