/**
 * HTML body of the weekly report email. Pure: data in, string out (no DB, no email
 * transport). Every dynamic value is HTML-escaped, since names, clients and notes
 * come from user input. Styles are inline because email clients drop <style> blocks.
 */
import type { ResumenReporteMoneda } from "./reporte-semanal";

export interface ReporteVenta {
  numero: string;
  fecha: string;
  cliente: string | null;
  telefono: string | null;
  pais: string;
  moneda: string;
  total: number;
}

export interface ReporteEmpleado {
  nombre: string;
  puesto: string;
  pais: string;
  moneda: string;
  /** Attendance per day, Monday to Saturday: 0, 0.5 or 1. */
  asistencia: number[];
  dias: number;
  adelantos: number;
  neto: number;
}

export interface ReporteSemanalDatos {
  semana: string;
  diasLabels: string[];
  ventas: ReporteVenta[];
  ventasTotales: { CRC: number; USD: number };
  empleados: ReporteEmpleado[];
  resumen: { CRC: ResumenReporteMoneda; USD: ResumenReporteMoneda };
  /** Which currency buckets have payroll rows or stray advances. */
  planillaMonedas: { CRC: boolean; USD: boolean };
  generadoEl: string;
}

const NAVY = "#1E3A5F";
const GREEN = "#166534";
const RED = "#DC2626";
const MUTED = "#6B7280";
const BORDER = "#E5E7EB";

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatMoney(amount: number, moneda: string): string {
  const symbol = moneda === "USD" ? "$" : "₡";
  return `${symbol} ${amount.toLocaleString("es-CR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const th = (label: string, align = "left", bg = NAVY) =>
  `<th style="padding:8px 10px;background:${bg};color:#fff;font-size:12px;text-align:${align};white-space:nowrap;">${escapeHtml(label)}</th>`;

const td = (content: string, align = "left", extra = "") =>
  `<td style="padding:7px 10px;border-bottom:1px solid ${BORDER};font-size:13px;text-align:${align};${extra}">${content}</td>`;

const table = (head: string, body: string) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:8px 0 24px;">` +
  `<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;

const section = (title: string) =>
  `<h3 style="margin:24px 0 4px;color:${NAVY};font-size:16px;">${escapeHtml(title)}</h3>`;

function renderResumen(d: ReporteSemanalDatos): string {
  const row = (label: string, value: string, opts: { bold?: boolean; color?: string } = {}) =>
    `<tr>${td(escapeHtml(label), "left", opts.bold ? "font-weight:700;" : "")}` +
    `${td(escapeHtml(value), "right", `font-weight:${opts.bold ? 700 : 600};${opts.color ? `color:${opts.color};` : ""}`)}</tr>`;

  const rows = [
    row("Ventas registradas", String(d.ventas.length)),
    row("Empleados activos", String(d.empleados.length)),
    row("Ingresos CRC", formatMoney(d.ventasTotales.CRC, "CRC")),
    row("Ingresos USD", formatMoney(d.ventasTotales.USD, "USD")),
    row("Salarios netos por pagar — CR (₡)", formatMoney(d.resumen.CRC.neto, "CRC")),
    row("Adelantos pagados — CR (₡)", formatMoney(d.resumen.CRC.adelantos, "CRC")),
    row("Costo de planilla — CR (₡)", formatMoney(d.resumen.CRC.costoPlanilla, "CRC"), { bold: true }),
    row("Salarios netos por pagar — PA ($)", formatMoney(d.resumen.USD.neto, "USD")),
    row("Adelantos pagados — PA ($)", formatMoney(d.resumen.USD.adelantos, "USD")),
    row("Costo de planilla — PA ($)", formatMoney(d.resumen.USD.costoPlanilla, "USD"), { bold: true }),
    row("Balance neto CRC (ventas − costo de planilla)", formatMoney(d.resumen.CRC.balance, "CRC"), {
      bold: true, color: d.resumen.CRC.balance >= 0 ? GREEN : RED,
    }),
    row("Balance neto USD (ventas − costo de planilla)", formatMoney(d.resumen.USD.balance, "USD"), {
      bold: true, color: d.resumen.USD.balance >= 0 ? GREEN : RED,
    }),
  ].join("");

  return section("Resumen") + table(th("Concepto") + th("Monto", "right"), rows);
}

function renderVentas(d: ReporteSemanalDatos): string {
  const head = th("Factura") + th("Fecha") + th("Cliente") + th("Teléfono") + th("País") + th("Moneda") + th("Total", "right");

  const rows = d.ventas.length === 0
    ? `<tr><td colspan="7" style="padding:12px;text-align:center;color:${MUTED};font-size:13px;">Sin ventas registradas en este período</td></tr>`
    : d.ventas.map(v =>
        `<tr>${td(escapeHtml(v.numero))}${td(escapeHtml(v.fecha))}${td(escapeHtml(v.cliente ?? "—"))}` +
        `${td(escapeHtml(v.telefono ?? "—"))}${td(escapeHtml(v.pais))}${td(escapeHtml(v.moneda))}` +
        `${td(escapeHtml(formatMoney(v.total, v.moneda)), "right")}</tr>`).join("");

  const totalRow = (label: string, amount: number, moneda: string) =>
    `<tr>${td("", "left", "background:#FEF3C7;")}${td("", "left", "background:#FEF3C7;")}${td("", "left", "background:#FEF3C7;")}` +
    `${td("", "left", "background:#FEF3C7;")}${td("", "left", "background:#FEF3C7;")}` +
    `${td(`<strong>${escapeHtml(label)}</strong>`, "left", "background:#FEF3C7;")}` +
    `${td(`<strong>${escapeHtml(formatMoney(amount, moneda))}</strong>`, "right", "background:#FEF3C7;")}</tr>`;

  const totals =
    (d.ventasTotales.CRC > 0 ? totalRow("Total CRC", d.ventasTotales.CRC, "CRC") : "") +
    (d.ventasTotales.USD > 0 ? totalRow("Total USD", d.ventasTotales.USD, "USD") : "");

  return section("Ventas") + table(head, rows + totals);
}

function renderPlanilla(d: ReporteSemanalDatos): string {
  const head =
    th("Empleado", "left", GREEN) + th("Puesto", "left", GREEN) + th("País", "center", GREEN) +
    d.diasLabels.map(l => th(l, "center", GREEN)).join("") +
    th("Días", "center", GREEN) + th("Adelantos", "right", GREEN) + th("Salario neto", "right", GREEN);

  const mark = (v: number) =>
    v === 1 ? `<span style="color:${GREEN};font-weight:700;">✓</span>`
    : v === 0.5 ? `<span style="color:#B45309;font-weight:700;">½</span>`
    : `<span style="color:#9CA3AF;">—</span>`;

  const rows = d.empleados.length === 0
    ? `<tr><td colspan="${6 + d.diasLabels.length}" style="padding:12px;text-align:center;color:${MUTED};font-size:13px;">Sin empleados activos</td></tr>`
    : d.empleados.map(e =>
        `<tr>${td(escapeHtml(e.nombre))}${td(escapeHtml(e.puesto))}${td(escapeHtml(e.pais), "center")}` +
        e.asistencia.map(v => td(mark(v), "center")).join("") +
        `${td(`${e.dias}/6`, "center")}${td(escapeHtml(formatMoney(e.adelantos, e.moneda)), "right")}` +
        `${td(escapeHtml(formatMoney(e.neto, e.moneda)), "right", e.neto < 0 ? `color:${RED};font-weight:700;` : "")}</tr>`).join("");

  const cols = 3 + d.diasLabels.length + 1;
  const bucket = (label: string, moneda: "CRC" | "USD") => {
    if (!d.planillaMonedas[moneda]) return "";
    const r = d.resumen[moneda];
    const cell = "background:#FEF3C7;";
    let out =
      `<tr><td colspan="${cols - 1}" style="padding:7px 10px;font-size:13px;${cell}"><strong>${escapeHtml(label)}</strong></td>` +
      `${td(`<strong>${escapeHtml(formatMoney(r.adelantos, moneda))}</strong>`, "right", cell)}` +
      `${td(`<strong>${escapeHtml(formatMoney(r.neto, moneda))}</strong>`, "right", cell + (r.netoNegativo ? `color:${RED};` : ""))}</tr>`;
    if (r.adelantosOtraMoneda > 0) {
      out += `<tr><td colspan="${cols + 1}" style="padding:4px 10px;font-size:11px;font-style:italic;color:${MUTED};">` +
        `Incluye ${escapeHtml(formatMoney(r.adelantosOtraMoneda, moneda))} en adelantos de empleados que ahora cobran en otra moneda</td></tr>`;
    }
    return out;
  };

  return section("Personal y salarios") + table(head, rows + bucket("TOTAL CR (₡)", "CRC") + bucket("TOTAL PA ($)", "USD"));
}

export function renderReporteSemanalHtml(d: ReporteSemanalDatos): string {
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:900px;margin:0 auto;color:#374151;">` +
    `<h2 style="color:${NAVY};margin-bottom:4px;">Reporte semanal</h2>` +
    `<p style="color:${MUTED};margin-top:0;">Semana del <strong>${escapeHtml(d.semana)}</strong></p>` +
    renderResumen(d) + renderVentas(d) + renderPlanilla(d) +
    `<p style="font-size:12px;color:#9CA3AF;">Generado el ${escapeHtml(d.generadoEl)}</p></div>`;
}
