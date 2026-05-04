import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";
import { Resend } from "resend";

// ── Auth ──────────────────────────────────────────────────────────────────────

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // dev: skip check
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

// ── Date helpers ──────────────────────────────────────────────────────────────

interface WeekRange {
  start: string;  // YYYY-MM-DD Monday
  end: string;    // YYYY-MM-DD Friday
  label: string;  // "28 abr al 2 may 2025"
}

function getPreviousWeek(override?: string): WeekRange {
  let monday: Date;

  if (override) {
    monday = new Date(override + "T00:00:00");
  } else {
    const now = new Date();
    const day = now.getDay();
    const daysBack = (day === 0 ? 6 : day - 1) + 7; // go to previous Monday
    monday = new Date(now);
    monday.setDate(now.getDate() - daysBack);
    monday.setHours(0, 0, 0, 0);
  }

  const sabado = new Date(monday);
  sabado.setDate(monday.getDate() + 5);

  const fmt = (d: Date) =>
    d.toLocaleDateString("es-CR", { day: "numeric", month: "short" });

  return {
    start: monday.toISOString().slice(0, 10),
    end:   sabado.toISOString().slice(0, 10),
    label: `${fmt(monday)} al ${fmt(sabado)} ${sabado.getFullYear()}`,
  };
}

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("es-CR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
}

// ── Excel builder ─────────────────────────────────────────────────────────────

const BLUE   = "FF1E3A5F";
const WHITE  = "FFFFFFFF";
const LIGHT  = "FFF0F4FA";
const GREEN  = "FF166534";
const YELLOW = "FFFEF3C7";

function styleHeader(row: ExcelJS.Row, bgColor = BLUE) {
  row.eachCell(cell => {
    cell.font = { bold: true, color: { argb: WHITE }, size: 11 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgColor } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
    };
  });
  row.height = 22;
}

function styleDataRow(row: ExcelJS.Row, even: boolean) {
  row.eachCell(cell => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: even ? LIGHT : WHITE } };
    cell.alignment = { vertical: "middle" };
  });
  row.height = 18;
}

function styleTotalRow(row: ExcelJS.Row) {
  row.eachCell(cell => {
    cell.font = { bold: true, size: 11 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: YELLOW } };
    cell.alignment = { vertical: "middle" };
    cell.border = { top: { style: "medium", color: { argb: "FFD97706" } } };
  });
  row.height = 20;
}

// ── Main handler ──────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const weekOverride = req.nextUrl.searchParams.get("week") ?? undefined;
  const week = getPreviousWeek(weekOverride);

  // ── Supabase service-role client (no user session needed) ──
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );

  // ── Fetch data ──
  const [ventasRes, personalRes, asistenciaRes] = await Promise.all([
    sb.from("ventas")
      .select("numero_factura, fecha, cliente_nombre, cliente_tel, pais, moneda, total")
      .eq("anulada", false)
      .gte("fecha", week.start)
      .lte("fecha", week.end)
      .order("fecha"),
    sb.from("personal").select("*").eq("activo", true).order("nombre"),
    sb.from("asistencia")
      .select("personal_id, fecha, presente")
      .gte("fecha", week.start)
      .lte("fecha", week.end),
  ]);

  if (ventasRes.error)    throw new Error(ventasRes.error.message);
  if (personalRes.error)  throw new Error(personalRes.error.message);
  if (asistenciaRes.error) throw new Error(asistenciaRes.error.message);

  const ventas     = ventasRes.data    ?? [];
  const empleados  = personalRes.data  ?? [];
  const asistencia = asistenciaRes.data ?? [];

  // Build attendance lookup: personalId_fecha → presente
  const attMap: Record<string, boolean> = {};
  asistencia.forEach(a => { attMap[`${a.personal_id}_${a.fecha}`] = a.presente; });

  // Week days Mon–Sat
  const weekDays: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(week.start + "T00:00:00");
    d.setDate(d.getDate() + i);
    weekDays.push(d.toISOString().slice(0, 10));
  }
  const dayLabels = weekDays.map(d =>
    new Date(d + "T00:00:00").toLocaleDateString("es-CR", { weekday: "short", day: "numeric", month: "short" })
  );

  // ── Build Excel ──
  const wb = new ExcelJS.Workbook();
  wb.creator = "Control Industrial";
  wb.created = new Date();

  // ────────────────────────────────────────────────────────────────────────────
  // HOJA 1: Ventas
  // ────────────────────────────────────────────────────────────────────────────
  const wsV = wb.addWorksheet("Ventas");
  wsV.columns = [
    { key: "factura",  width: 16 },
    { key: "fecha",    width: 13 },
    { key: "cliente",  width: 28 },
    { key: "tel",      width: 15 },
    { key: "pais",     width: 12 },
    { key: "moneda",   width: 10 },
    { key: "total",    width: 16 },
  ];

  const hdrV = wsV.addRow(["Factura", "Fecha", "Cliente", "Teléfono", "País", "Moneda", "Total"]);
  styleHeader(hdrV);

  let totalCRC = 0, totalUSD = 0;
  ventas.forEach((v, i) => {
    const row = wsV.addRow([
      v.numero_factura,
      fmtDate(v.fecha),
      v.cliente_nombre ?? "—",
      v.cliente_tel    ?? "—",
      v.pais === "CR" ? "Costa Rica" : "Panamá",
      v.moneda,
      v.total,
    ]);
    styleDataRow(row, i % 2 === 0);
    row.getCell(7).numFmt = v.moneda === "CRC" ? "₡#,##0.00" : "$#,##0.00";
    row.getCell(7).alignment = { horizontal: "right" };
    if (v.moneda === "CRC") totalCRC += v.total;
    else totalUSD += v.total;
  });

  if (ventas.length === 0) {
    const r = wsV.addRow(["Sin ventas registradas en este período", "", "", "", "", "", ""]);
    r.getCell(1).alignment = { horizontal: "center" };
    wsV.mergeCells(`A${r.number}:G${r.number}`);
  }

  // Totals by currency
  if (totalCRC > 0) {
    const r = wsV.addRow(["", "", "", "", "", "Total CRC", totalCRC]);
    styleTotalRow(r);
    r.getCell(7).numFmt = "₡#,##0.00";
    r.getCell(7).alignment = { horizontal: "right" };
  }
  if (totalUSD > 0) {
    const r = wsV.addRow(["", "", "", "", "", "Total USD", totalUSD]);
    styleTotalRow(r);
    r.getCell(7).numFmt = "$#,##0.00";
    r.getCell(7).alignment = { horizontal: "right" };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // HOJA 2: Personal y Salarios
  // ────────────────────────────────────────────────────────────────────────────
  const wsP = wb.addWorksheet("Personal y Salarios");
  wsP.columns = [
    { key: "nombre",  width: 26 },
    { key: "puesto",  width: 18 },
    { key: "d1",      width: 14 },
    { key: "d2",      width: 14 },
    { key: "d3",      width: 14 },
    { key: "d4",      width: 14 },
    { key: "d5",      width: 14 },
    { key: "d6",      width: 14 },
    { key: "dias",    width: 10 },
    { key: "salario", width: 18 },
  ];

  const hdrP = wsP.addRow([
    "Empleado", "Puesto",
    dayLabels[0], dayLabels[1], dayLabels[2], dayLabels[3], dayLabels[4], dayLabels[5],
    "Días", "Salario pagado",
  ]);
  styleHeader(hdrP, GREEN);

  let totalSalarios = 0;
  empleados.forEach((emp, i) => {
    const presencias = weekDays.map(d => attMap[`${emp.id}_${d}`] ?? false);
    const diasPresente = presencias.filter(Boolean).length;
    const salarioPagado = emp.salario * (diasPresente / 6);
    totalSalarios += salarioPagado;

    const row = wsP.addRow([
      emp.nombre,
      emp.puesto,
      ...presencias.map(p => (p ? "✓" : "—")),
      `${diasPresente}/6`,
      salarioPagado,
    ]);
    styleDataRow(row, i % 2 === 0);

    // Color presence cells
    presencias.forEach((p, ci) => {
      const cell = row.getCell(3 + ci);
      cell.alignment = { horizontal: "center" };
      cell.font = { color: { argb: p ? "FF166534" : "FF9CA3AF" }, bold: p };
    });
    row.getCell(9).alignment = { horizontal: "center" };
    row.getCell(10).numFmt = "₡#,##0.00";
    row.getCell(10).alignment = { horizontal: "right" };
  });

  if (empleados.length === 0) {
    const r = wsP.addRow(["Sin empleados registrados", "", "", "", "", "", "", "", "", ""]);
    wsP.mergeCells(`A${r.number}:J${r.number}`);
  }

  const totalRow = wsP.addRow([
    "", "TOTAL SALARIOS", "", "", "", "", "", "", "",
    totalSalarios,
  ]);
  styleTotalRow(totalRow);
  totalRow.getCell(10).numFmt = "₡#,##0.00";
  totalRow.getCell(10).alignment = { horizontal: "right" };
  totalRow.getCell(2).font = { bold: true };

  // ────────────────────────────────────────────────────────────────────────────
  // HOJA 3: Resumen
  // ────────────────────────────────────────────────────────────────────────────
  const wsR = wb.addWorksheet("Resumen");
  wsR.columns = [{ width: 30 }, { width: 20 }];

  const title = wsR.addRow([`Reporte Semana — ${week.label}`]);
  title.getCell(1).font = { bold: true, size: 14, color: { argb: BLUE } };
  wsR.addRow([]);

  const addKV = (label: string, value: string | number, numFmt?: string) => {
    const r = wsR.addRow([label, value]);
    r.getCell(1).font = { color: { argb: "FF374151" } };
    r.getCell(2).font = { bold: true };
    if (numFmt) r.getCell(2).numFmt = numFmt;
    r.getCell(2).alignment = { horizontal: "right" };
    return r;
  };

  addKV("Período",        `${fmtDate(week.start)} – ${fmtDate(week.end)}`);
  addKV("Total ventas",   ventas.length, "#,##0");
  addKV("Ingresos CRC",   totalCRC, "₡#,##0.00");
  addKV("Ingresos USD",   totalUSD, "$#,##0.00");
  wsR.addRow([]);
  addKV("Empleados activos", empleados.length, "#,##0");
  addKV("Total salarios pagados", totalSalarios, "₡#,##0.00");
  wsR.addRow([]);
  const balance = totalCRC - totalSalarios;
  const balRow = addKV("Balance neto CRC (ventas − salarios)", balance, "₡#,##0.00");
  balRow.getCell(2).font = { bold: true, color: { argb: balance >= 0 ? "FF166534" : "FFDC2626" } };
  wsR.addRow([]);
  addKV("Generado el", new Date().toLocaleString("es-CR"));

  // ── Export to buffer ──
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());

  // ── Send email ──
  const resend = new Resend(process.env.RESEND_API_KEY!);
  const recipients = (process.env.REPORT_RECIPIENTS ?? "bavaleriom@gmail.com").split(",").map(e => e.trim());
  const filename = `reporte-semana-${week.start}.xlsx`;

  const { error: emailError } = await resend.emails.send({
    from: process.env.REPORT_FROM ?? "Reportes Control Industrial <onboarding@resend.dev>",
    to: recipients,
    subject: `Reporte Semana del ${week.label}`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;">
        <h2 style="color:#1E3A5F;margin-bottom:4px;">Reporte Semanal</h2>
        <p style="color:#6B7280;margin-top:0;">Semana del <strong>${week.label}</strong></p>
        <hr style="border:none;border-top:1px solid #E5E7EB;margin:16px 0;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:6px 0;color:#374151;">Ventas registradas</td><td style="text-align:right;font-weight:600;">${ventas.length}</td></tr>
          <tr><td style="padding:6px 0;color:#374151;">Ingresos CRC</td><td style="text-align:right;font-weight:600;">₡ ${totalCRC.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
          <tr><td style="padding:6px 0;color:#374151;">Ingresos USD</td><td style="text-align:right;font-weight:600;">$ ${totalUSD.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
          <tr style="border-top:1px solid #E5E7EB;"><td style="padding:6px 0;color:#374151;">Salarios pagados (CRC)</td><td style="text-align:right;font-weight:600;">₡ ${totalSalarios.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
        </table>
        <hr style="border:none;border-top:1px solid #E5E7EB;margin:16px 0;">
        <p style="font-size:12px;color:#9CA3AF;">Adjunto encontrará el archivo Excel con el detalle completo de ventas y nómina.</p>
      </div>
    `,
    attachments: [{ filename, content: buffer }],
  });

  if (emailError) {
    console.error("Email error:", emailError);
    return NextResponse.json({ error: "Email falló", detail: emailError }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    week: week.label,
    ventas: ventas.length,
    salarios: totalSalarios,
    enviado_a: recipients,
  });
}
