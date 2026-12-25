import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db";
import { eq, and, gte, lte, asc } from "drizzle-orm";
import nodemailer from "nodemailer";
import { calcularNominaSemana } from "@/modules/personal/calculos";
import { resumenReporteSemanal } from "@/modules/personal/reporte-semanal";
import { fetchAdelantosSemana } from "@/modules/personal";
import { renderReporteSemanalHtml } from "@/modules/personal/reporte-semanal-html";

// ── Auth ──────────────────────────────────────────────────────────────────────

// Fails closed: without CRON_SECRET configured, nobody can trigger the report.
function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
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
  });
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

  const balanceCRC = resumen.CRC.balance;
  const balanceUSD = resumen.USD.balance;

  const html = renderReporteSemanalHtml({
    semana: week.label,
    diasLabels: dayLabels,
    ventas: ventas.map(v => ({
      numero: v.numero_factura,
      fecha: fmtDate(v.fecha),
      cliente: v.cliente_nombre,
      telefono: v.cliente_tel,
      pais: v.pais === "CR" ? "Costa Rica" : "Panamá",
      moneda: v.moneda,
      total: Number(v.total),
    })),
    ventasTotales: { CRC: totalVentasCRC, USD: totalVentasUSD },
    empleados: empleadosDetalle.map(emp => ({
      nombre: emp.nombre,
      puesto: emp.puesto,
      pais: emp.pais,
      moneda: emp.moneda,
      asistencia: weekDays.map(d => attMap[`${emp.id}_${d}`] ?? 0),
      dias: emp.dias,
      adelantos: emp.adelantos,
      neto: emp.pagado,
    })),
    resumen,
    planillaMonedas: { CRC: Boolean(tCRC), USD: Boolean(tUSD) },
    generadoEl: new Date().toLocaleString("es-CR", { timeZone: "America/Costa_Rica" }),
  });

  // ── Send via Gmail ──
  try {
    await sendGmail({
      mail,
      to:       mail.recipients,
      subject:  `Reporte Semana del ${week.label}`,
      html,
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
