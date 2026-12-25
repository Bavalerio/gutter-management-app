import { describe, it, expect } from "vitest";
import { escapeHtml, formatMoney, renderReporteSemanalHtml, type ReporteSemanalDatos } from "./reporte-semanal-html";

const zero = { ventas: 0, neto: 0, adelantos: 0, adelantosOtraMoneda: 0, costoPlanilla: 0, balance: 0, netoNegativo: false };

function datos(over: Partial<ReporteSemanalDatos> = {}): ReporteSemanalDatos {
  return {
    semana: "14 dic al 19 dic 2026",
    diasLabels: ["lun", "mar", "mié", "jue", "vie", "sáb"],
    ventas: [],
    ventasTotales: { CRC: 0, USD: 0 },
    empleados: [],
    resumen: { CRC: { ...zero }, USD: { ...zero } },
    planillaMonedas: { CRC: false, USD: false },
    generadoEl: "25/12/2026, 10:00:00",
    ...over,
  };
}

describe("escapeHtml / formatMoney", () => {
  it("escapes HTML-significant characters", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;");
  });

  it("formats colones and dollars with two decimals", () => {
    expect(formatMoney(1234.5, "CRC")).toContain("₡");
    expect(formatMoney(1234.5, "USD")).toContain("$");
    expect(formatMoney(1234.5, "CRC")).toMatch(/50$/);
  });
});

describe("renderReporteSemanalHtml", () => {
  it("renders the three sections as tables with the week label", () => {
    const html = renderReporteSemanalHtml(datos());
    expect(html).toContain("14 dic al 19 dic 2026");
    expect(html.match(/<table/g)).toHaveLength(3);
    for (const title of ["Resumen", "Ventas", "Personal y salarios"]) expect(html).toContain(title);
  });

  it("shows empty-state rows when there is nothing to report", () => {
    const html = renderReporteSemanalHtml(datos());
    expect(html).toContain("Sin ventas registradas en este período");
    expect(html).toContain("Sin empleados activos");
  });

  it("lists sales and only prints a total for currencies that have sales", () => {
    const html = renderReporteSemanalHtml(datos({
      ventas: [{ numero: "F-2026-010", fecha: "15/12/2026", cliente: "Pedro", telefono: null, pais: "Costa Rica", moneda: "CRC", total: 50000 }],
      ventasTotales: { CRC: 50000, USD: 0 },
    }));
    expect(html).toContain("F-2026-010");
    expect(html).toContain("Total CRC");
    expect(html).not.toContain("Total USD");
  });

  it("escapes user-supplied names and clients", () => {
    const html = renderReporteSemanalHtml(datos({
      ventas: [{ numero: "F-1", fecha: "x", cliente: "<img src=x onerror=alert(1)>", telefono: null, pais: "Costa Rica", moneda: "CRC", total: 1 }],
      empleados: [{ nombre: "Ana <b>", puesto: "Soldadora", pais: "CR", moneda: "CRC", asistencia: [1, 1, 0.5, 0, 0, 0], dias: 2.5, adelantos: 0, neto: 100 }],
    }));
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Ana <b>");
    expect(html).toContain("&lt;img");
    expect(html).toContain("Ana &lt;b&gt;");
  });

  it("marks attendance, flags negative net pay and totals each payroll currency bucket", () => {
    const html = renderReporteSemanalHtml(datos({
      empleados: [{ nombre: "Luis", puesto: "Ayudante", pais: "CR", moneda: "CRC", asistencia: [1, 0.5, 0, 0, 0, 0], dias: 1.5, adelantos: 50000, neto: -10000 }],
      resumen: { CRC: { ...zero, neto: -10000, adelantos: 50000, adelantosOtraMoneda: 5000, costoPlanilla: 40000, netoNegativo: true }, USD: { ...zero } },
      planillaMonedas: { CRC: true, USD: false },
    }));
    expect(html).toContain("✓");
    expect(html).toContain("½");
    expect(html).toContain("1.5/6");
    expect(html).toContain("TOTAL CR (₡)");
    expect(html).not.toContain("TOTAL PA ($)");
    expect(html).toContain("adelantos de empleados que ahora cobran en otra moneda");
    expect(html).toContain("#DC2626");
  });
});
