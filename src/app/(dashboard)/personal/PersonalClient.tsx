"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus, Pencil, Trash2, X, Search, HandCoins, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useTranslations, useLocale } from "next-intl";
import useSWR from "swr";
import { formatCurrency } from "@/lib/utils";
import type { Empleado, AsistenciaRecord, WeeklyAttendance } from "@/modules/personal";
import type { Adelanto } from "@/modules/personal/types";
import { calcularSalarioSemana, totalesNetosPorMoneda, totalAdelantosPorEmpleado, MONEDAS } from "@/modules/personal/calculos";
import { AdelantosModal } from "./AdelantosModal";
import { useSavingAction } from "@/hooks/useSavingAction";
import { IconButton } from "@/components/ui/IconButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { translateApiError } from "@/lib/error-i18n";
import { DEFAULT_COUNTRY, dateFromYmd, mondayOf, todayIn, toYmd } from "@/lib/business-date";

// ── Date helpers ──────────────────────────────────────────────────────────────

// The payroll week starts from today's date on the company calendar (Costa Rica), not from the browser's
// clock or timezone; keys are built from local calendar fields so no timezone can shift a day.
const toYMD = toYmd;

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
  const te = useTranslations("errors");
  const [nombre,  setNombre]  = useState(initial?.nombre  ?? "");
  const [puesto,  setPuesto]  = useState(initial?.puesto  ?? "");
  const [salario, setSalario] = useState(String(initial?.salario ?? ""));
  const [pais,    setPais]    = useState(initial?.pais    ?? "CR");
  const [moneda,  setMoneda]  = useState(initial?.moneda  ?? "CRC");
  const { saving, run } = useSavingAction();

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

    const body = initial
      ? { id: initial.id, data: { nombre: nombre.trim(), puesto: puesto.trim(), salario: parseFloat(salario) || 0, pais, moneda } }
      : { nombre: nombre.trim(), puesto: puesto.trim(), salario: parseFloat(salario) || 0, pais, moneda };

    try {
      const res = await run(() =>
        fetch("/api/personal", {
          method: initial ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      );

      if (res.ok) {
        const saved = await res.json() as Empleado;
        toast.success(initial ? t("empleadoActualizado") : t("empleadoAgregado"));
        onSaved(saved);
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, tc("errorGuardar")));
      }
    } catch {
      toast.error(tc("errorGuardar"));
    }
  }

  const currencySymbol = moneda === "CRC" ? "₡ CRC" : "$ USD";

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">{initial ? t("editarEmpleado") : t("agregarEmpleado")}</h2>
          <IconButton label={tc("cerrar")} side="bottom" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" disabled={saving}><X size={18} /></IconButton>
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
            <button type="button" onClick={onClose} className="btn-secondary flex-1" disabled={saving}>{tc("cancelar")}</button>
            <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving}>
              {saving && <Loader2 size={16} className="animate-spin" />}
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

  const [monday, setMonday] = useState(() => dateFromYmd(mondayOf(todayIn(DEFAULT_COUNTRY))));
  const [attendanceMap, setAttendanceMap] = useState<Record<string, number>>({});
  const [modal, setModal] = useState<"add" | Empleado | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Empleado | null>(null);
  const [adelantosModal, setAdelantosModal] = useState<Empleado | null>(null);
  const [searchQ, setSearchQ] = useState("");

  const weekKey = `/api/asistencia?week=${toYMD(monday)}`;
  const { data, isLoading: loading, mutate } = useSWR<WeeklyAttendance>(weekKey, (url: string) => fetch(url).then(r => r.json()), {
    dedupingInterval: 10 * 1000,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  const weekStartYMD = toYMD(monday);
  const weekEndDate = new Date(monday);
  weekEndDate.setDate(monday.getDate() + 5);
  const weekEndYMD = toYMD(weekEndDate);

  const adelantosKey = `/api/adelantos?week_start=${weekStartYMD}&week_end=${weekEndYMD}`;
  const { data: adelantosData, error: adelantosError, isLoading: adelantosLoading, mutate: mutateAdelantos } = useSWR<{ adelantos: Adelanto[]; week_start: string; week_end: string }>(
    adelantosKey,
    // Advances subtract from the displayed "net" pay, so a failed fetch here
    // must not be swallowed: treat a non-2xx response as an SWR error too
    // (plain `fetch(...).then(r => r.json())` would otherwise resolve
    // "successfully" with an error payload, and the page would silently
    // keep showing gross pay as if it were net).
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`No se pudieron cargar los adelantos (status ${res.status})`);
      return res.json();
    },
    {
      dedupingInterval: 10 * 1000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    },
  );
  const adelantos = adelantosData?.adelantos ?? [];
  const adelantosPorEmpleado = totalAdelantosPorEmpleado(adelantos);
  // True while the advances figure can't be trusted yet: still loading (first
  // load, or every week navigation before the response lands) or outright
  // failed. Either way, `adelantos` above is an empty placeholder, not a
  // confirmed zero — net pay must be withheld rather than shown as gross.
  const adelantosUnavailable = adelantosLoading || Boolean(adelantosError);

  // Reset the local (optimistic) attendance map whenever fresh server data arrives.
  const [syncedData, setSyncedData] = useState<typeof data>(undefined);
  if (data !== syncedData) {
    setSyncedData(data);
    if (data) {
      const map: Record<string, number> = {};
      data.records.forEach((r: AsistenciaRecord) => { map[`${r.personal_id}_${r.fecha}`] = r.valor ?? (r.presente ? 1 : 0); });
      setAttendanceMap(map);
    }
  }

  const weekDates = getWeekDates(monday);
  const intlLocale = locale === "es" ? "es-CR" : "en-US";

  const DAYS = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(2024, 0, 1 + i); // Jan 1 2024 is a Monday
    return d.toLocaleDateString(intlLocale, { weekday: "short" });
  });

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

  async function handleDelete(id: string) {
    const res = await fetch("/api/personal", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setDeleteTarget(null);
    if (res.ok) {
      toast.success(t("empleadoEliminado"));
      void mutate();
    } else {
      toast.error(t("errorEliminar"));
    }
  }

  function handleSaved() {
    setModal(null);
    void mutate();
  }

  const allEmpleados = data?.empleados ?? [];
  const empleados = searchQ.trim()
    ? allEmpleados.filter(e => e.nombre.toLowerCase().includes(searchQ.toLowerCase()) || e.puesto.toLowerCase().includes(searchQ.toLowerCase()))
    : allEmpleados;

  function salarioSemanaDeEmpleado(emp: Empleado) {
    const valorTotal = weekDates.reduce((s, d) => s + (attendanceMap[`${emp.id}_${toYMD(d)}`] ?? 0), 0);
    return calcularSalarioSemana({
      salarioBase: emp.salario,
      moneda: emp.moneda,
      valorTotalAsistencia: valorTotal,
      adelantos: adelantosPorEmpleado[emp.id],
    });
  }

  // Separate weekly totals by currency (net of advances, enforcing the
  // currency rule — see calculos.ts). `null` while the advances fetch is
  // still loading OR has failed: we deliberately do NOT fall back to gross
  // pay in either case, since presenting that as "net" would hide a real
  // payroll gap from the admin — whether it's a transient loading window or
  // an outright error.
  const totalesPorMoneda = adelantosUnavailable ? null : totalesNetosPorMoneda(empleados.map(salarioSemanaDeEmpleado));

  // Which currency footer rows to render. Once advances have loaded, a
  // currency can show up ONLY because of a stray advance (e.g. an employee's
  // old ₡ advance after they switched to USD) — totalesPorMoneda reports
  // that bucket even with zero current employees in it, and we must not
  // gate the row on "does any employee currently use this currency". While
  // loading/errored we don't have that information yet, so we fall back to
  // the currencies employees are currently paid in (the row will show the
  // "—" placeholder, not a wrong total).
  const monedasAMostrar = totalesPorMoneda
    ? MONEDAS.filter(m => totalesPorMoneda[m])
    : MONEDAS.filter(m => empleados.some(e => e.moneda === m));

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
            <span className="absolute right-2 top-1/2 -translate-y-1/2">
              <IconButton label={tc("limpiarBusqueda")} side="bottom" onClick={() => setSearchQ("")} className="text-gray-400 hover:text-gray-600">
                <X size={14} />
              </IconButton>
            </span>
          )}
        </div>
      </div>

      {/* ── Advances load error/loading banner ── */}
      {/* Persistent (not a toast that disappears): the net-pay column below is
          unreliable while this is shown, so the admin must not miss it.
          Error gets the amber "something's wrong, retry" treatment; a plain
          loading window (first load / week navigation) gets a neutral,
          non-alarming one with no retry button, since there's nothing to
          retry yet. */}
      {adelantosError ? (
        <div className="card p-3 bg-amber-50 border border-amber-200 flex items-center gap-2 text-sm text-amber-800">
          <AlertTriangle size={16} className="shrink-0" />
          <span className="flex-1">{t("errorCargarAdelantos")}</span>
          <button onClick={() => void mutateAdelantos()} className="btn-secondary text-xs px-2 py-1">
            {tc("reintentar")}
          </button>
        </div>
      ) : adelantosLoading ? (
        <div className="card p-3 bg-gray-50 border border-gray-200 flex items-center gap-2 text-sm text-gray-500">
          <span className="flex-1">{t("cargandoAdelantos")}</span>
        </div>
      ) : null}

      {/* ── Week navigation ── */}
      <div className="flex items-center justify-between">
        <IconButton label={t("semanaAnterior")} side="bottom" onClick={prevWeek} className="btn-secondary p-2"><ChevronLeft size={16} /></IconButton>
        <span className="text-sm font-medium text-gray-700">{formatWeekLabel(monday, intlLocale)}</span>
        <IconButton label={t("semanaSiguiente")} side="bottom" onClick={nextWeek} className="btn-secondary p-2"><ChevronRight size={16} /></IconButton>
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
                const { neto: salarioNeto, moneda, negativo, adelantosOtraMoneda } = salarioSemanaDeEmpleado(emp);
                const diasLabel = Number.isInteger(valorTotal) ? `${valorTotal}/6` : `${valorTotal}/6`;
                const empAdelantos = adelantos.filter(a => a.personal_id === emp.id);
                // True when this employee has an advance recorded in a currency other
                // than their current one (e.g. an old ₡ advance after switching to $).
                // It is never deducted from this week's pay — it's accounted for in
                // that other currency's footer bucket instead — so the admin needs a
                // visible pointer to where it went.
                const tieneAdelantoOtraMoneda = MONEDAS.some(m => m !== moneda && adelantosOtraMoneda[m] !== 0);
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
                          <IconButton
                            label={valor === 1 ? t("diaCompleto") : valor === 0.5 ? t("medioDia") : t("ausente")}
                            side="top"
                            onClick={() => toggleDay(emp.id, ymd)}
                            className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                              valor === 1   ? "bg-green-100 text-green-700 hover:bg-green-200" :
                              valor === 0.5 ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200" :
                                             "bg-gray-100 text-gray-400 hover:bg-gray-200"
                            }`}
                          >
                            {valor === 1 ? "✓" : valor === 0.5 ? "½" : "–"}
                          </IconButton>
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
                    {adelantosUnavailable ? (
                      <td className="text-right px-4 py-3 font-medium text-gray-400" title={adelantosError ? t("errorCargarAdelantos") : t("cargandoAdelantos")}>
                        <span className="inline-flex items-center gap-1 justify-end">
                          {adelantosError && <AlertTriangle size={12} />}
                          {"—"}
                        </span>
                      </td>
                    ) : (
                      <td className={`text-right px-4 py-3 font-medium ${negativo ? "text-red-600" : "text-gray-900"}`}>
                        <span className="inline-flex items-center gap-1 justify-end">
                          {negativo && <AlertTriangle size={12} />}
                          {formatCurrency(salarioNeto, moneda)}
                        </span>
                      </td>
                    )}
                    <td className="px-2 py-3">
                      <div className="flex gap-1 justify-end">
                        <IconButton
                          label={tieneAdelantoOtraMoneda ? t("adelantoOtraMonedaTooltip") : t("verAdelantos")}
                          onClick={() => setAdelantosModal(emp)}
                          className="relative p-1.5 text-gray-400 hover:text-amber-600 rounded"
                        >
                          <HandCoins size={13} />
                          {empAdelantos.length > 0 && (
                            <span className="absolute -top-1 -right-1 bg-amber-500 text-white text-[9px] font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center leading-none">
                              {empAdelantos.length}
                            </span>
                          )}
                          {tieneAdelantoOtraMoneda && (
                            <span
                              className="absolute -bottom-0.5 -left-0.5 w-2 h-2 rounded-full bg-blue-500 ring-1 ring-white"
                              aria-hidden="true"
                            />
                          )}
                        </IconButton>
                        <IconButton
                          label={t("editarEmpleado")}
                          onClick={() => setModal(emp)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                        ><Pencil size={13} /></IconButton>
                        <IconButton
                          label={tc("eliminar")}
                          onClick={() => setDeleteTarget(emp)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                        ><Trash2 size={13} /></IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {empleados.length > 0 && !loading && (
            <tfoot>
              {monedasAMostrar.map((m, i) => {
                const total = totalesPorMoneda?.[m];
                return (
                  <tr key={m} className={i === 0 ? "border-t border-gray-200 bg-gray-50" : "border-t border-gray-100 bg-gray-50"}>
                    <td className="px-4 py-2 text-xs font-semibold text-gray-600" colSpan={8}>
                      {m === "CRC" ? t("totalCR") : t("totalPA")}
                      {/* A stray advance in this currency from an employee now paid in
                          another one: cash already out the door, but not deducted
                          from anyone's pay in THIS bucket (no FX rate) — call it out
                          so the admin isn't left reconciling the gap themselves. */}
                      {total && total.adelantosOtraMoneda > 0 && (
                        <div className="text-[10px] font-normal text-amber-600 mt-0.5">
                          <span>{t("adelantosOtraMonedaNota")}</span> {formatCurrency(total.adelantosOtraMoneda, m)}
                        </div>
                      )}
                    </td>
                    <td
                      className={`text-right px-4 py-2 text-sm font-bold ${total ? (total.negativo ? "text-red-600" : "text-gray-900") : "text-gray-400"}`}
                      title={total ? undefined : (adelantosError ? t("errorCargarAdelantos") : t("cargandoAdelantos"))}
                    >
                      {total ? formatCurrency(total.neto, m) : "—"}
                    </td>
                    <td />
                  </tr>
                );
              })}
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

      {deleteTarget && (
        <ConfirmDialog
          title={t("eliminarEmpleadoTitulo", { nombre: deleteTarget.nombre })}
          description={t("confirmarEliminar", { nombre: deleteTarget.nombre })}
          confirmLabel={tc("eliminar")}
          onConfirm={() => handleDelete(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {adelantosModal !== null && (
        <AdelantosModal
          empleado={adelantosModal}
          adelantos={adelantos.filter(a => a.personal_id === adelantosModal.id)}
          loadError={Boolean(adelantosError)}
          loading={adelantosLoading}
          weekStart={weekStartYMD}
          weekEnd={weekEndYMD}
          onClose={() => setAdelantosModal(null)}
          onChanged={() => void mutateAdelantos()}
        />
      )}
    </div>
  );
}
