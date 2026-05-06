import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db";
import { eq, and, gte, lte, asc } from "drizzle-orm";
import ExcelJS from "exceljs";
import nodemailer from "nodemailer";

// ── Auth ──────────────────────────────────────────────────────────────────────

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

// ── Date helpers ──────────────────────────────────────────────────────────────

interface WeekRange {
  start: string; // YYYY-MM-DD Monday
  end: string;   // YYYY-MM-DD Saturday
  label: string; // "28 abr al 2 may 2026"
}

function getPreviousWeek(override?: string): WeekRange {
  let monday: Date;
  if (override) {
    monday = new Date(override + "T00:00:00");
  } else {
    const now = new Date();
    const day = now.getDay();
    const daysBack = (day === 0 ? 6 : day - 1) + 7;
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

// ── Gmail sender ──────────────────────────────────────────────────────────────

async function sendGmail(opts: {
  to: string[];
  subject: string;
  html: string;
  filename: string;
  buffer: Buffer;
}) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_FROM ?? "bryanvale91@gmail.com",
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });

  await transporter.sendMail({
    from:    `Reportes Control Industrial <${process.env.GMAIL_FROM ?? "bryanvale91@gmail.com"}>`,
    to:      opts.to,
    subject: opts.subject,
    html:    opts.html,
    attachments: [{ filename: opts.filename, content: opts.buffer }],
  });
}

// ── Excel styles ──────────────────────────────────────────────────────────────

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
    cell.border = { bottom: { style: "thin", color: { argb: "FFD1D5DB" } } };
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

  // ── Fetch data ──
  const [ventas, empleados, asistenciaRows] = await Promise.all([
    db.select()
      .from(schema.ventas)
      .where(and(
        eq(schema.ventas.anulada, false),
        gte(schema.ventas.fecha, week.start),
        lte(schema.ventas.fecha, week.end),
      ))
      .orderBy(asc(schema.ventas.fecha)),

    db.select()
      .from(schema.personal)
      .where(eq(schema.personal.activo, true))
      .orderBy(asc(schema.personal.nombre)),

    db.select()
      .from(schema.asistencia)
      .where(and(
        gte(schema.asistencia.fecha, week.start),
        lte(schema.asistencia.fecha, week.end),
      )),
  ]);

  const attMap: Record<string, number> = {};
  asistenciaRows.forEach(a => { attMap[`${a.personal_id}_${a.fecha}`] = Number(a.valor ?? (a.presente ? 1 : 0)); });

  const weekDays: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(week.start + "T00:00:00");
    d.setDate(d.getDate() + i);
    weekDays.push(d.toISOString().slice(0, 10));
  }
  const dayLabels = weekDays.map(d =>
    new Date(d + "T00:00:00").toLocaleDateString("es-CR", {
      weekday: "short", day: "numeric", month: "short",
    })
  );

  // ── Aggregate sales ──
  let totalVentasCRC = 0, totalVentasUSD = 0;
  ventas.forEach(v => {
    const t = Number(v.total);
    if (v.moneda === "USD") totalVentasUSD += t;
    else totalVentasCRC += t;
  });

  // ── Aggregate payroll (split by currency) ──
  interface EmpDetalle {
    id: string; nombre: string; puesto: string;
    pais: string; moneda: string;
    salario_base: number; dias: number; pagado: number;
  }
  let totalSalariosCRC = 0, totalSalariosUSD = 0;
  const empleadosDetalle: EmpDetalle[] = empleados.map(emp => {
    const salario = Number(emp.salario);
    const moneda = emp.moneda ?? "CRC";
    const valores = weekDays.map(d => attMap[`${emp.id}_${d}`] ?? 0);
    const dias = valores.reduce((sum, v) => sum + v, 0);
    const pagado = salario * (dias / 6);
    if (moneda === "USD") totalSalariosUSD += pagado;
    else totalSalariosCRC += pagado;
    return {
      id: emp.id, nombre: emp.nombre, puesto: emp.puesto,
      pais: emp.pais ?? "CR", moneda,
      salario_base: salario, dias, pagado,
    };
  });

  // ── Build Excel ──
  const wb = new ExcelJS.Workbook();
  wb.creator = "Control Industrial";
  wb.created = new Date();

  // HOJA 1: Ventas
  const wsV = wb.addWorksheet("Ventas");
  wsV.columns = [
    { key: "factura", width: 16 }, { key: "fecha",   width: 13 },
    { key: "cliente", width: 28 }, { key: "tel",     width: 15 },
    { key: "pais",    width: 12 }, { key: "moneda",  width: 10 },
    { key: "total",   width: 16 },
  ];
  styleHeader(wsV.addRow(["Factura", "Fecha", "Cliente", "Teléfono", "País", "Moneda", "Total"]));

  ventas.forEach((v, i) => {
    const total = Number(v.total);
    const row = wsV.addRow([
      v.numero_factura,
      fmtDate(v.fecha),
      v.cliente_nombre ?? "—",
      v.cliente_tel    ?? "—",
      v.pais === "CR" ? "Costa Rica" : "Panamá",
      v.moneda,
      total,
    ]);
    styleDataRow(row, i % 2 === 0);
    row.getCell(7).numFmt = v.moneda === "CRC" ? "₡#,##0.00" : "$#,##0.00";
    row.getCell(7).alignment = { horizontal: "right" };
  });

  if (ventas.length === 0) {
    const r = wsV.addRow(["Sin ventas registradas en este período", "", "", "", "", "", ""]);
    r.getCell(1).alignment = { horizontal: "center" };
    wsV.mergeCells(`A${r.number}:G${r.number}`);
  }
  if (totalVentasCRC > 0) {
    const r = wsV.addRow(["", "", "", "", "", "Total CRC", totalVentasCRC]);
    styleTotalRow(r);
    r.getCell(7).numFmt = "₡#,##0.00";
    r.getCell(7).alignment = { horizontal: "right" };
  }
  if (totalVentasUSD > 0) {
    const r = wsV.addRow(["", "", "", "", "", "Total USD", totalVentasUSD]);
    styleTotalRow(r);
    r.getCell(7).numFmt = "$#,##0.00";
    r.getCell(7).alignment = { horizontal: "right" };
  }

  // HOJA 2: Personal y Salarios
  const wsP = wb.addWorksheet("Personal y Salarios");
  wsP.columns = [
    { key: "nombre",  width: 26 }, { key: "puesto",  width: 18 },
    { key: "pais",    width: 8  },
    { key: "d1", width: 14 }, { key: "d2", width: 14 },
    { key: "d3", width: 14 }, { key: "d4", width: 14 },
    { key: "d5", width: 14 }, { key: "d6", width: 14 },
    { key: "dias",    width: 10 }, { key: "salario", width: 18 },
  ];
  styleHeader(wsP.addRow([
    "Empleado", "Puesto", "País",
    dayLabels[0], dayLabels[1], dayLabels[2],
    dayLabels[3], dayLabels[4], dayLabels[5],
    "Días", "Salario pagado",
  ]), GREEN);

  empleadosDetalle.forEach((emp, i) => {
    const valores = weekDays.map(d => attMap[`${emp.id}_${d}`] ?? 0);
    const isCRC = emp.moneda === "CRC";
    const diasLabel = Number.isInteger(emp.dias) ? `${emp.dias}/6` : `${emp.dias}/6`;
    const row = wsP.addRow([
      emp.nombre, emp.puesto, emp.pais,
      ...valores.map(v => v === 1 ? "✓" : v === 0.5 ? "½" : "—"),
      diasLabel,
      emp.pagado,
    ]);
    styleDataRow(row, i % 2 === 0);
    valores.forEach((v, ci) => {
      const cell = row.getCell(4 + ci);
      cell.alignment = { horizontal: "center" };
      if (v === 1)   { cell.font = { color: { argb: "FF166534" }, bold: true }; }
      else if (v === 0.5) { cell.font = { color: { argb: "FFB45309" }, bold: true }; }
      else           { cell.font = { color: { argb: "FF9CA3AF" } }; }
    });
    row.getCell(3).alignment  = { horizontal: "center" };
    row.getCell(10).alignment = { horizontal: "center" };
    row.getCell(11).numFmt    = isCRC ? "₡#,##0.00" : "$#,##0.00";
    row.getCell(11).alignment = { horizontal: "right" };
  });

  if (totalSalariosCRC > 0) {
    const r = wsP.addRow(["", "TOTAL CR (₡)", "", "", "", "", "", "", "", "", totalSalariosCRC]);
    styleTotalRow(r);
    r.getCell(11).numFmt = "₡#,##0.00";
    r.getCell(11).alignment = { horizontal: "right" };
    r.getCell(2).font = { bold: true };
  }
  if (totalSalariosUSD > 0) {
    const r = wsP.addRow(["", "TOTAL PA ($)", "", "", "", "", "", "", "", "", totalSalariosUSD]);
    styleTotalRow(r);
    r.getCell(11).numFmt = "$#,##0.00";
    r.getCell(11).alignment = { horizontal: "right" };
    r.getCell(2).font = { bold: true };
  }

  // HOJA 3: Resumen
  const wsR = wb.addWorksheet("Resumen");
  wsR.columns = [{ width: 38 }, { width: 20 }];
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

  addKV("Período",                  week.label);
  addKV("Total ventas",             ventas.length,       "#,##0");
  addKV("Ingresos CRC",             totalVentasCRC,      "₡#,##0.00");
  addKV("Ingresos USD",             totalVentasUSD,      "$#,##0.00");
  wsR.addRow([]);
  addKV("Empleados activos",        empleados.length,    "#,##0");
  addKV("Salarios pagados — CR (₡)", totalSalariosCRC,   "₡#,##0.00");
  addKV("Salarios pagados — PA ($)", totalSalariosUSD,   "$#,##0.00");
  wsR.addRow([]);
  const balanceCRC = totalVentasCRC - totalSalariosCRC;
  const balRow = addKV("Balance neto CRC (ventas − salarios)", balanceCRC, "₡#,##0.00");
  balRow.getCell(2).font = { bold: true, color: { argb: balanceCRC >= 0 ? "FF166534" : "FFDC2626" } };
  wsR.addRow([]);
  addKV("Generado el", new Date().toLocaleString("es-CR"));

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  const filename = `reporte-semana-${week.start}.xlsx`;

  // ── Send via Gmail ──
  const recipients = (process.env.REPORT_RECIPIENTS ?? "bavaleriom@gmail.com")
    .split(",").map(e => e.trim());

  await sendGmail({
    to:       recipients,
    subject:  `Reporte Semana del ${week.label}`,
    filename,
    buffer,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;">
        <h2 style="color:#1E3A5F;margin-bottom:4px;">Reporte Semanal</h2>
        <p style="color:#6B7280;margin-top:0;">Semana del <strong>${week.label}</strong></p>
        <hr style="border:none;border-top:1px solid #E5E7EB;margin:16px 0;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:6px 0;color:#374151;">Ventas registradas</td>
              <td style="text-align:right;font-weight:600;">${ventas.length}</td></tr>
          <tr><td style="padding:6px 0;color:#374151;">Ingresos CRC</td>
              <td style="text-align:right;font-weight:600;">₡ ${totalVentasCRC.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
          <tr><td style="padding:6px 0;color:#374151;">Ingresos USD</td>
              <td style="text-align:right;font-weight:600;">$ ${totalVentasUSD.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
          <tr style="border-top:1px solid #E5E7EB;">
              <td style="padding:6px 0;color:#374151;">Salarios pagados CR (₡)</td>
              <td style="text-align:right;font-weight:600;">₡ ${totalSalariosCRC.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
          <tr><td style="padding:6px 0;color:#374151;">Salarios pagados PA ($)</td>
              <td style="text-align:right;font-weight:600;">$ ${totalSalariosUSD.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</td></tr>
        </table>
        <hr style="border:none;border-top:1px solid #E5E7EB;margin:16px 0;">
        <p style="font-size:12px;color:#9CA3AF;">Adjunto el archivo Excel con detalle completo.</p>
      </div>
    `,
  });

  // ── Persist report to DB (fire-and-forget — don't fail the response if this fails) ──
  try {
    await db
      .insert(schema.reportesSemanales)
      .values({
        week_start:         week.start,
        week_end:           week.end,
        num_ventas:         ventas.length,
        total_ventas_crc:   String(totalVentasCRC),
        total_ventas_usd:   String(totalVentasUSD),
        num_empleados:      empleados.length,
        total_salarios_crc: String(totalSalariosCRC),
        total_salarios_usd: String(totalSalariosUSD),
        detalle: {
          empleados: empleadosDetalle,
          ventas: ventas.map(v => ({
            factura: v.numero_factura,
            fecha:   v.fecha,
            cliente: v.cliente_nombre ?? null,
            pais:    v.pais,
            moneda:  v.moneda,
            total:   Number(v.total),
          })),
        },
      })
      .onConflictDoUpdate({
        target: schema.reportesSemanales.week_start,
        set: {
          num_ventas:         ventas.length,
          total_ventas_crc:   String(totalVentasCRC),
          total_ventas_usd:   String(totalVentasUSD),
          num_empleados:      empleados.length,
          total_salarios_crc: String(totalSalariosCRC),
          total_salarios_usd: String(totalSalariosUSD),
          detalle: {
            empleados: empleadosDetalle,
            ventas: ventas.map(v => ({
              factura: v.numero_factura,
              fecha:   v.fecha,
              cliente: v.cliente_nombre ?? null,
              pais:    v.pais,
              moneda:  v.moneda,
              total:   Number(v.total),
            })),
          },
        },
      });
  } catch (err) {
    console.error("[reporte-semanal] Error persisting to DB:", err);
  }

  return NextResponse.json({
    ok: true,
    week: week.label,
    ventas: ventas.length,
    salarios_crc: totalSalariosCRC,
    salarios_usd: totalSalariosUSD,
    enviado_a: recipients,
  });
}
