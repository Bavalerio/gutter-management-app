"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, X, Search } from "lucide-react";
import { toast } from "sonner";
import { useTranslations, useLocale } from "next-intl";
import { formatCurrency } from "@/lib/utils";
import type { Empleado, AsistenciaRecord, WeeklyAttendance } from "@/modules/personal";

// ── Date helpers ──────────────────────────────────────────────────────────────

function getMondayOf(d: Date): Date {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function toYMD(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getWeekDates(monday: Date): Date[] {
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function formatWeekLabel(monday: Date, loc: string): string {
  const sabado = new Date(monday);
  sabado.setDate(monday.getDate() + 5);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  return `${monday.toLocaleDateString(loc, opts)} – ${sabado.toLocaleDateString(loc, opts)} ${sabado.getFullYear()}`;
}

// ── Employee modal ─────────────────────────────────────────────────────────────

interface ModalProps {
  initial?: Empleado;
  onClose: () => void;
  onSaved: (e: Empleado) => void;
}

function EmpleadoModal({ initial, onClose, onSaved }: ModalProps) {
  const t = useTranslations("personal");
  const tc = useTranslations("common");
  const [nombre,  setNombre]  = useState(initial?.nombre  ?? "");
  const [puesto,  setPuesto]  = useState(initial?.puesto  ?? "");
  const [salario, setSalario] = useState(String(initial?.salario ?? ""));
  const [pais,    setPais]    = useState(initial?.pais    ?? "CR");
  const [moneda,  setMoneda]  = useState(initial?.moneda  ?? "CRC");
  const [saving,  setSaving]  = useState(false);

  // Sync currency when country changes
  function handlePaisChange(value: string) {
    setPais(value);
    setMoneda(value === "CR" ? "CRC" : "USD");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim() || !puesto.trim()) {
      toast.error(`${tc("nombre")} y ${t("puesto").toLowerCase()} son requeridos`);
      return;
    }

    setSaving(true);
    const body = initial
      ? { id: initial.id, data: { nombre: nombre.trim(), puesto: puesto.trim(), salario: parseFloat(salario) || 0, pais, moneda } }
      : { nombre: nombre.trim(), puesto: puesto.trim(), salario: parseFloat(salario) || 0, pais, moneda };

    const res = await fetch("/api/personal", {
      method: initial ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);

    if (res.ok) {
      const saved = await res.json() as Empleado;
      toast.success(initial ? t("empleadoActualizado") : t("empleadoAgregado"));
      onSaved(saved);
    } else {
      const j = await res.json();
      toast.error(j.error ?? tc("guardando"));
    }
  }

  const currencySymbol = moneda === "CRC" ? "₡ CRC" : "$ USD";

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">{initial ? t("editarEmpleado") : t("agregarEmpleado")}</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">{tc("nombre")}</label>
            <input className="input" value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Juan Pérez" required />
          </div>
          <div>
            <label className="label">{t("puesto")}</label>
            <input className="input" value={puesto} onChange={e => setPuesto(e.target.value)} placeholder="Ej: Instalador, Soldador" required />
          </div>
          <div>
            <label className="label">{tc("pais")}</label>
            <select className="input" value={pais} onChange={e => handlePaisChange(e.target.value)}>
              <option value="CR">{tc("costaRica")} (₡ CRC)</option>
              <option value="PA">{tc("panama")} ($ USD)</option>
            </select>
          </div>
          <div>
            <label className="label">{t("salarioSemanal")} — {currencySymbol}</label>
            <input className="input" type="number" min="0" step="0.01" value={salario} onChange={e => setSalario(e.target.value)} placeholder="0.00" />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{tc("cancelar")}</button>
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? tc("guardando") : tc("guardar")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export function PersonalClient() {
  const t = useTranslations("personal");
  const tc = useTranslations("common");
  const locale = useLocale();

  const [monday, setMonday] = useState(() => getMondayOf(new Date()));
  const [data, setData]     = useState<WeeklyAttendance | null>(null);
  const [loading, setLoading] = useState(true);

  const [attendanceMap, setAttendanceMap] = useState<Record<string, number>>({});
  const [modal, setModal] = useState<"add" | Empleado | null>(null);
  const [searchQ, setSearchQ] = useState("");

  const weekDates = getWeekDates(monday);
  const intlLocale = locale === "es" ? "es-CR" : "en-US";

  const DAYS = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(2024, 0, 1 + i); // Jan 1 2024 is a Monday
    return d.toLocaleDateString(intlLocale, { weekday: "short" });
  });

  const loadWeek = useCallback(async (mon: Date) => {
    setLoading(true);
    const res = await fetch(`/api/asistencia?week=${toYMD(mon)}`);
    if (res.ok) {
      const d = await res.json() as WeeklyAttendance;
      setData(d);
      const map: Record<string, number> = {};
      d.records.forEach((r: AsistenciaRecord) => { map[`${r.personal_id}_${r.fecha}`] = r.valor ?? (r.presente ? 1 : 0); });
      setAttendanceMap(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadWeek(monday); }, [monday, loadWeek]);

  function prevWeek() { const d = new Date(monday); d.setDate(d.getDate() - 7); setMonday(d); }
  function nextWeek() { const d = new Date(monday); d.setDate(d.getDate() + 7); setMonday(d); }

  async function toggleDay(personalId: string, fecha: string) {
    const key = `${personalId}_${fecha}`;
    const current = attendanceMap[key] ?? 0;
    // Cycle: 0 (absent) → 1 (full) → 0.5 (half) → 0
    const next = current === 0 ? 1 : current === 1 ? 0.5 : 0;

    setAttendanceMap(prev => ({ ...prev, [key]: next }));

    const res = await fetch("/api/asistencia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personal_id: personalId, fecha, valor: next }),
    });

    if (!res.ok) {
      setAttendanceMap(prev => ({ ...prev, [key]: current }));
      toast.error(t("errorAsistencia"));
    }
  }

  async function handleDelete(id: string, nombre: string) {
    if (!confirm(t("confirmarEliminar", { nombre }))) return;
    const res = await fetch("/api/personal", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      toast.success(t("empleadoEliminado"));
      loadWeek(monday);
    } else {
      toast.error(t("errorEliminar"));
    }
  }

  function handleSaved() {
    setModal(null);
    loadWeek(monday);
  }

  const allEmpleados = data?.empleados ?? [];
  const empleados = searchQ.trim()
    ? allEmpleados.filter(e => e.nombre.toLowerCase().includes(searchQ.toLowerCase()) || e.puesto.toLowerCase().includes(searchQ.toLowerCase()))
    : allEmpleados;

  // Separate weekly totals by currency
  function weeklyTotalByCurrency(moneda: "CRC" | "USD"): number {
    return empleados
      .filter(emp => emp.moneda === moneda)
      .reduce((sum, emp) => {
        const valorTotal = weekDates.reduce((s, d) => s + (attendanceMap[`${emp.id}_${toYMD(d)}`] ?? 0), 0);
        return sum + emp.salario * (valorTotal / 6);
      }, 0);
  }

  const hasCRC = empleados.some(e => e.moneda === "CRC");
  const hasUSD = empleados.some(e => e.moneda === "USD");

  return (
    <div className="space-y-4">

      {/* ── Search bar ── */}
      <div className="card p-3 flex gap-2 items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input text-sm h-9 pl-7 pr-8 w-full"
            placeholder={t("buscarPorNombrePuesto")}
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
          />
          {searchQ && (
            <button onClick={() => setSearchQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* ── Week navigation ── */}
      <div className="flex items-center justify-between">
        <button onClick={prevWeek} className="btn-secondary p-2"><ChevronLeft size={16} /></button>
        <span className="text-sm font-medium text-gray-700">{formatWeekLabel(monday, intlLocale)}</span>
        <button onClick={nextWeek} className="btn-secondary p-2"><ChevronRight size={16} /></button>
      </div>

      {/* ── Attendance grid ── */}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-4 py-3 font-medium text-gray-600 min-w-[140px]">{t("empleado")}</th>
              {weekDates.map((d, i) => (
                <th key={i} className="text-center px-3 py-3 font-medium text-gray-600 min-w-[60px]">
                  <div>{DAYS[i]}</div>
                  <div className="text-xs text-gray-400 font-normal">{d.getDate()}</div>
                </th>
              ))}
              <th className="text-center px-3 py-3 font-medium text-gray-600 min-w-[60px]">{tc("cantidad")}</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600 min-w-[110px]">{t("salarioSemanal")}</th>
              <th className="px-2 py-3 w-16" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="text-center py-8 text-gray-400">{t("cargando")}</td></tr>
            ) : empleados.length === 0 ? (
              <tr><td colSpan={10} className="text-center py-8 text-gray-400">{t("sinEmpleados")}</td></tr>
            ) : (
              empleados.map(emp => {
                const valorTotal = weekDates.reduce((s, d) => s + (attendanceMap[`${emp.id}_${toYMD(d)}`] ?? 0), 0);
                const salarioSemana = emp.salario * (valorTotal / 6);
                const moneda = (emp.moneda ?? "CRC") as "CRC" | "USD";
                const diasLabel = Number.isInteger(valorTotal) ? `${valorTotal}/6` : `${valorTotal}/6`;
                return (
                  <tr key={emp.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          emp.pais === "PA"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-green-100 text-green-700"
                        }`}>
                          {emp.pais ?? "CR"}
                        </span>
                        <span className="font-medium text-gray-900 truncate max-w-[110px]">{emp.nombre}</span>
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5 pl-0.5">{emp.puesto}</div>
                    </td>
                    {weekDates.map((d, i) => {
                      const ymd = toYMD(d);
                      const key = `${emp.id}_${ymd}`;
                      const valor = attendanceMap[key] ?? 0;
                      return (
                        <td key={i} className="text-center px-3 py-3">
                          <button
                            onClick={() => toggleDay(emp.id, ymd)}
                            title={valor === 1 ? "Día completo" : valor === 0.5 ? "Medio día" : "Ausente"}
                            className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                              valor === 1   ? "bg-green-100 text-green-700 hover:bg-green-200" :
                              valor === 0.5 ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200" :
                                             "bg-gray-100 text-gray-400 hover:bg-gray-200"
                            }`}
                          >
                            {valor === 1 ? "✓" : valor === 0.5 ? "½" : "–"}
                          </button>
                        </td>
                      );
                    })}
                    <td className="text-center px-3 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        valorTotal === 6 ? "bg-green-100 text-green-700" :
                        valorTotal === 0 ? "bg-gray-100 text-gray-500" :
                                          "bg-yellow-100 text-yellow-700"
                      }`}>
                        {diasLabel}
                      </span>
                    </td>
                    <td className="text-right px-4 py-3 font-medium text-gray-900">
                      {formatCurrency(salarioSemana, moneda)}
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex gap-1 justify-end">
                        <button
                          onClick={() => setModal(emp)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                        ><Pencil size={13} /></button>
                        <button
                          onClick={() => handleDelete(emp.id, emp.nombre)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                        ><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {empleados.length > 0 && !loading && (
            <tfoot>
              {hasCRC && (
                <tr className="border-t border-gray-200 bg-gray-50">
                  <td className="px-4 py-2 text-xs font-semibold text-gray-600" colSpan={8}>{t("totalCR")}</td>
                  <td className="text-right px-4 py-2 text-sm font-bold text-gray-900">
                    {formatCurrency(weeklyTotalByCurrency("CRC"), "CRC")}
                  </td>
                  <td />
                </tr>
              )}
              {hasUSD && (
                <tr className="border-t border-gray-100 bg-gray-50">
                  <td className="px-4 py-2 text-xs font-semibold text-gray-600" colSpan={8}>{t("totalPA")}</td>
                  <td className="text-right px-4 py-2 text-sm font-bold text-gray-900">
                    {formatCurrency(weeklyTotalByCurrency("USD"), "USD")}
                  </td>
                  <td />
                </tr>
              )}
            </tfoot>
          )}
        </table>
      </div>

      {/* ── Add employee button ── */}
      <button
        onClick={() => setModal("add")}
        className="btn-secondary flex items-center gap-2 text-sm"
      >
        <Plus size={15} /> {t("agregarEmpleado")}
      </button>

      {/* ── Modal ── */}
      {modal !== null && (
        <EmpleadoModal
          initial={modal === "add" ? undefined : modal}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
