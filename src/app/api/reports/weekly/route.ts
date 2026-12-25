import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db";
import { eq, and, gte, lte, asc } from "drizzle-orm";
import ExcelJS from "exceljs";
import nodemailer from "nodemailer";
import { calcularNominaSemana } from "@/modules/personal/calculos";
import { resumenReporteSemanal } from "@/modules/personal/reporte-semanal";
import { fetchAdelantosSemana } from "@/modules/personal";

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

export interface MailConfig {
  user: string;
  pass: string;
  recipients: string[];
}

/** Mail settings come only from the environment; there are no built-in fallback addresses. */
function readMailConfig(): { config: MailConfig; missing?: never } | { config?: never; missing: string[] } {
  const user = process.env.GMAIL_FROM?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  const recipients = (process.env.REPORT_RECIPIENTS ?? "").split(",").map(e => e.trim()).filter(Boolean);

  const missing = [
    !user && "GMAIL_FROM",
    !pass && "GMAIL_APP_PASSWORD",
    recipients.length === 0 && "REPORT_RECIPIENTS",
  ].filter((v): v is string => Boolean(v));

  return missing.length > 0 ? { missing } : { config: { user: user!, pass: pass!, recipients } };
}

async function sendGmail(opts: {
  mail: MailConfig;
  to: string[];
  subject: string;
  html: string;
  filename: string;
  buffer: Buffer;
}) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: opts.mail.user,
      pass: opts.mail.pass,
    },
  });

  await transporter.sendMail({
    from:    `Reportes Control Industrial <${opts.mail.user}>`,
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

  const mailSettings = readMailConfig();
  if (mailSettings.missing) {
    return NextResponse.json(
      { error: `Falta configurar variables de entorno de correo: ${mailSettings.missing.join(", ")}` },
      { status: 500 },
    );
  }
  const mail = mailSettings.config;

  const weekOverride = req.nextUrl.searchParams.get("week") ?? undefined;
  const week = getPreviousWeek(weekOverride);

  // ── Fetch data ──
  const [ventas, empleados, asistenciaRows, adelantos] = await Promise.all([
    db.select()
      .from(schema.ventas)
      .where(and(
        eq(schema.ventas.anulada, false),
        eq(schema.ventas.tipo, "factura"),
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

    // All employees' advances in the week; calcularNominaSemana only uses the listed ones.
    fetchAdelantosSemana(undefined, week.start, week.end),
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

  // ── Aggregate payroll (split by currency, net of salary advances) ──
  // Same calculation as the Personal page (calculos.ts): gross prorated by
  // attendance minus same-currency advances dated in the week; advances in
  // another currency are charged to their own currency bucket.
  const diasDe = (personalId: string) =>
    weekDays.reduce((sum, d) => sum + (attMap[`${personalId}_${d}`] ?? 0), 0);
  const nomina = calcularNominaSemana(
    empleados.map(e => ({ id: e.id, salario: Number(e.salario), moneda: e.moneda ?? "CRC" })),
    diasDe,
    adelantos,
  );
  // Report figures (cost = net owed + advances paid; balance = sales − cost) come
  // from a pure, unit-tested function; this route only formats them.
  const resumen = resumenReporteSemanal(nomina.totales, { CRC: totalVentasCRC, USD: totalVentasUSD });
  const tCRC = nomina.totales.CRC; // presence/flags for the sheet's total rows
  const tUSD = nomina.totales.USD;
  const netoCRC      = resumen.CRC.neto,      netoUSD      = resumen.USD.neto;
  const adelantosCRC = resumen.CRC.adelantos, adelantosUSD = resumen.USD.adelantos;
  const totalSalariosCRC = resumen.CRC.costoPlanilla; // costo de planilla CRC (netos + adelantos)
  const totalSalariosUSD = resumen.USD.costoPlanilla; // costo de planilla USD (netos + adelantos)

  interface EmpDetalle {
    id: string; nombre: string; puesto: string;
    pais: string; moneda: string;
    salario_base: number; dias: number;
    bruto: number; adelantos: number;
    /** Net pay (bruto − same-currency advances). Kept as `pagado` for stored-report compatibility. */
    pagado: number;
  }
  const empleadosDetalle: EmpDetalle[] = empleados.map(emp => {
    const s = nomina.porEmpleado[emp.id];
    return {
      id: emp.id, nombre: emp.nombre, puesto: emp.puesto,
      pais: emp.pais ?? "CR", moneda: s.moneda,
      salario_base: Number(emp.salario), dias: diasDe(emp.id),
      bruto: s.bruto, adelantos: s.adelantos, pagado: s.neto,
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
    { key: "dias",    width: 10 }, { key: "adelantos", width: 16 },
    { key: "salario", width: 18 },
  ];
  styleHeader(wsP.addRow([
    "Empleado", "Puesto", "País",
    dayLabels[0], dayLabels[1], dayLabels[2],
    dayLabels[3], dayLabels[4], dayLabels[5],
    "Días", "Adelantos", "Salario pagado (neto)",
  ]), GREEN);

  empleadosDetalle.forEach((emp, i) => {
    const valores = weekDays.map(d => attMap[`${emp.id}_${d}`] ?? 0);
    const isCRC = emp.moneda === "CRC";
    const diasLabel = Number.isInteger(emp.dias) ? `${emp.dias}/6` : `${emp.dias}/6`;
    const row = wsP.addRow([
      emp.nombre, emp.puesto, emp.pais,
      ...valores.map(v => v === 1 ? "✓" : v === 0.5 ? "½" : "—"),
      diasLabel,
      emp.adelantos,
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
    for (const c of [11, 12]) {
      row.getCell(c).numFmt    = isCRC ? "₡#,##0.00" : "$#,##0.00";
      row.getCell(c).alignment = { horizontal: "right" };
    }
    if (emp.pagado < 0) row.getCell(12).font = { bold: true, color: { argb: "FFDC2626" } };
  });

  // Totals per currency bucket: col 11 = all advances in that currency, col 12 = net still owed.
  // A bucket can exist with no employees (an advance recorded before the employee changed currency).
  const notaOtraMoneda = (monto: number, simbolo: string) => {
    const r = wsP.addRow(["", `Incluye ${simbolo}${monto.toLocaleString("es-CR", { minimumFractionDigits: 2 })} en adelantos de empleados que ahora cobran en otra moneda`]);
    r.getCell(2).font = { italic: true, size: 9, color: { argb: "FF6B7280" } };
  };
  if (tCRC) {
    const r = wsP.addRow(["", "TOTAL CR (₡)", "", "", "", "", "", "", "", "", adelantosCRC, netoCRC]);
    styleTotalRow(r);
    for (const c of [11, 12]) {
      r.getCell(c).numFmt = "₡#,##0.00";
      r.getCell(c).alignment = { horizontal: "right" };
    }
    if (tCRC.negativo) r.getCell(12).font = { bold: true, color: { argb: "FFDC2626" } };
    r.getCell(2).font = { bold: true };
  }
  if (tCRC && tCRC.adelantosOtraMoneda > 0) notaOtraMoneda(tCRC.adelantosOtraMoneda, "₡");
  if (tUSD) {
    const r = wsP.addRow(["", "TOTAL PA ($)", "", "", "", "", "", "", "", "", adelantosUSD, netoUSD]);
    styleTotalRow(r);
    for (const c of [11, 12]) {
      r.getCell(c).numFmt = "$#,##0.00";
      r.getCell(c).alignment = { horizontal: "right" };
    }
    if (tUSD.negativo) r.getCell(12).font = { bold: true, color: { argb: "FFDC2626" } };
    r.getCell(2).font = { bold: true };
  }
  if (tUSD && tUSD.adelantosOtraMoneda > 0) notaOtraMoneda(tUSD.adelantosOtraMoneda, "$");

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
  // Neto por pagar + adelantos pagados = costo de planilla (the advances are real cash out).
  addKV("Salarios netos por pagar — CR (₡)",   netoCRC,          "₡#,##0.00");
  addKV("Adelantos de salario pagados — CR (₡)", adelantosCRC,   "₡#,##0.00");
  addKV("Costo de planilla — CR (₡)",          totalSalariosCRC, "₡#,##0.00").getCell(1).font = { bold: true };
  addKV("Salarios netos por pagar — PA ($)",   netoUSD,          "$#,##0.00");
  addKV("Adelantos de salario pagados — PA ($)", adelantosUSD,   "$#,##0.00");
  addKV("Costo de planilla — PA ($)",          totalSalariosUSD, "$#,##0.00").getCell(1).font = { bold: true };
  wsR.addRow([]);
  const balanceCRC = resumen.CRC.balance;
  const balanceUSD = resumen.USD.balance;
  const balRow = addKV("Balance neto CRC (ventas − costo de planilla)", balanceCRC, "₡#,##0.00");
  balRow.getCell(2).font = { bold: true, color: { argb: balanceCRC >= 0 ? "FF166534" : "FFDC2626" } };
  const balRowUSD = addKV("Balance neto USD (ventas − costo de planilla)", balanceUSD, "$#,##0.00");
  balRowUSD.getCell(2).font = { bold: true, color: { argb: balanceUSD >= 0 ? "FF166534" : "FFDC2626" } };
  wsR.addRow([]);
  addKV("Generado el", new Date().toLocaleString("es-CR"));

  const fmtMonto = (n: number) => n.toLocaleString("es-CR", { minimumFractionDigits: 2 });
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  const filename = `reporte-semana-${week.start}.xlsx`;

  // ── Send via Gmail ──
  try {
    await sendGmail({
      mail,
      to:       mail.recipients,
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
                <td style="padding:6px 0;color:#374151;">Salarios netos por pagar CR (₡)</td>
                <td style="text-align:right;font-weight:600;">₡ ${fmtMonto(netoCRC)}</td></tr>
            <tr><td style="padding:6px 0;color:#374151;">Adelantos pagados CR (₡)</td>
                <td style="text-align:right;font-weight:600;">₡ ${fmtMonto(adelantosCRC)}</td></tr>
            <tr><td style="padding:6px 0;color:#374151;"><strong>Costo de planilla CR (₡)</strong></td>
                <td style="text-align:right;font-weight:700;">₡ ${fmtMonto(totalSalariosCRC)}</td></tr>
            <tr style="border-top:1px solid #E5E7EB;">
                <td style="padding:6px 0;color:#374151;">Salarios netos por pagar PA ($)</td>
                <td style="text-align:right;font-weight:600;">$ ${fmtMonto(netoUSD)}</td></tr>
            <tr><td style="padding:6px 0;color:#374151;">Adelantos pagados PA ($)</td>
                <td style="text-align:right;font-weight:600;">$ ${fmtMonto(adelantosUSD)}</td></tr>
            <tr><td style="padding:6px 0;color:#374151;"><strong>Costo de planilla PA ($)</strong></td>
                <td style="text-align:right;font-weight:700;">$ ${fmtMonto(totalSalariosUSD)}</td></tr>
          </table>
          <hr style="border:none;border-top:1px solid #E5E7EB;margin:16px 0;">
          <p style="font-size:12px;color:#9CA3AF;">Adjunto el archivo Excel con detalle completo.</p>
        </div>
      `,
    });
  } catch (err) {
    // Typically Gmail rejecting the credentials. Report it as JSON so the cause is visible to whoever triggered it.
    console.error("[reporte-semanal] Error sending email:", err);
    return NextResponse.json(
      { ok: false, stage: "email", error: err instanceof Error ? err.message : "No se pudo enviar el correo" },
      { status: 502 },
    );
  }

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
          totales_planilla: nomina.totales,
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
            totales_planilla: nomina.totales,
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
    salarios_crc: totalSalariosCRC, // costo de planilla (netos + adelantos)
    salarios_usd: totalSalariosUSD,
    salarios_netos_crc: netoCRC,
    salarios_netos_usd: netoUSD,
    adelantos_crc: adelantosCRC,
    adelantos_usd: adelantosUSD,
    balance_crc: balanceCRC,
    balance_usd: balanceUSD,
    enviado_a: mail.recipients,
  });
}
