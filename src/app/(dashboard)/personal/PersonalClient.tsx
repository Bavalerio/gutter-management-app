"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, X, Search } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import type { Empleado, AsistenciaRecord, WeeklyAttendance } from "@/modules/personal";

// ── Date helpers ──────────────────────────────────────────────────────────────

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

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

function formatWeekLabel(monday: Date): string {
  const sabado = new Date(monday);
  sabado.setDate(monday.getDate() + 5);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  return `${monday.toLocaleDateString("es-CR", opts)} – ${sabado.toLocaleDateString("es-CR", opts)} ${sabado.getFullYear()}`;
}

// ── Employee modal ─────────────────────────────────────────────────────────────

interface ModalProps {
  initial?: Empleado;
  onClose: () => void;
  onSaved: (e: Empleado) => void;
}

function EmpleadoModal({ initial, onClose, onSaved }: ModalProps) {
  const [nombre,  setNombre]  = useState(initial?.nombre  ?? "");
  const [puesto,  setPuesto]  = useState(initial?.puesto  ?? "");
  const [salario, setSalario] = useState(String(initial?.salario ?? ""));
  const [saving,  setSaving]  = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim() || !puesto.trim()) { toast.error("Nombre y puesto son requeridos"); return; }

    setSaving(true);
    const body = initial
      ? { id: initial.id, data: { nombre: nombre.trim(), puesto: puesto.trim(), salario: parseFloat(salario) || 0 } }
      : { nombre: nombre.trim(), puesto: puesto.trim(), salario: parseFloat(salario) || 0 };

    const res = await fetch("/api/personal", {
      method: initial ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);

    if (res.ok) {
      const saved = await res.json() as Empleado;
      toast.success(initial ? "Empleado actualizado" : "Empleado agregado");
      onSaved(saved);
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al guardar");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">{initial ? "Editar empleado" : "Agregar empleado"}</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Nombre completo</label>
            <input className="input" value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Juan Pérez" required />
          </div>
          <div>
            <label className="label">Puesto</label>
            <input className="input" value={puesto} onChange={e => setPuesto(e.target.value)} placeholder="Ej: Instalador, Soldador" required />
          </div>
          <div>
            <label className="label">Salario semanal (₡)</label>
            <input className="input" type="number" min="0" step="0.01" value={salario} onChange={e => setSalario(e.target.value)} placeholder="0.00" />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export function PersonalClient() {
  const [monday, setMonday] = useState(() => getMondayOf(new Date()));
  const [data, setData]     = useState<WeeklyAttendance | null>(null);
  const [loading, setLoading] = useState(true);

  // optimistic attendance map: `personalId_fecha` → presente
  const [attendanceMap, setAttendanceMap] = useState<Record<string, boolean>>({});

  const [modal, setModal] = useState<"add" | Empleado | null>(null);
  const [searchQ, setSearchQ] = useState("");

  const weekDates = getWeekDates(monday);

  const loadWeek = useCallback(async (mon: Date) => {
    setLoading(true);
    const res = await fetch(`/api/asistencia?week=${toYMD(mon)}`);
    if (res.ok) {
      const d = await res.json() as WeeklyAttendance;
      setData(d);
      const map: Record<string, boolean> = {};
      d.records.forEach((r: AsistenciaRecord) => { map[`${r.personal_id}_${r.fecha}`] = r.presente; });
      setAttendanceMap(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadWeek(monday); }, [monday, loadWeek]);

  function prevWeek() { const d = new Date(monday); d.setDate(d.getDate() - 7); setMonday(d); }
  function nextWeek() { const d = new Date(monday); d.setDate(d.getDate() + 7); setMonday(d); }

  async function toggleDay(personalId: string, fecha: string) {
    const key = `${personalId}_${fecha}`;
    const current = attendanceMap[key] ?? false;
    const next = !current;

    // Optimistic update
    setAttendanceMap(prev => ({ ...prev, [key]: next }));

    const res = await fetch("/api/asistencia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personal_id: personalId, fecha, presente: next }),
    });

    if (!res.ok) {
      // Revert on error
      setAttendanceMap(prev => ({ ...prev, [key]: current }));
      toast.error("Error al marcar asistencia");
    }
  }

  async function handleDelete(id: string, nombre: string) {
    if (!confirm(`¿Eliminar a ${nombre}? Se conservará su historial de asistencia.`)) return;
    const res = await fetch("/api/personal", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      toast.success("Empleado eliminado");
      loadWeek(monday);
    } else {
      toast.error("Error al eliminar");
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

  return (
    <div className="space-y-4">

      {/* ── Search bar ── */}
      <div className="card p-3 flex gap-2 items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input text-sm h-9 pl-7 pr-8 w-full"
            placeholder="Buscar empleado por nombre o puesto…"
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
        <span className="text-sm font-medium text-gray-700">{formatWeekLabel(monday)}</span>
        <button onClick={nextWeek} className="btn-secondary p-2"><ChevronRight size={16} /></button>
      </div>

      {/* ── Attendance grid ── */}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-4 py-3 font-medium text-gray-600 min-w-[140px]">Empleado</th>
              {weekDates.map((d, i) => (
                <th key={i} className="text-center px-3 py-3 font-medium text-gray-600 min-w-[60px]">
                  <div>{DAYS[i]}</div>
                  <div className="text-xs text-gray-400 font-normal">{d.getDate()}</div>
                </th>
              ))}
              <th className="text-center px-3 py-3 font-medium text-gray-600 min-w-[60px]">Días</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600 min-w-[100px]">Salario</th>
              <th className="px-2 py-3 w-16" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="text-center py-8 text-gray-400">Cargando...</td></tr>
            ) : empleados.length === 0 ? (
              <tr><td colSpan={10} className="text-center py-8 text-gray-400">No hay empleados registrados.</td></tr>
            ) : (
              empleados.map(emp => {
                const diasPresente = weekDates.filter(d => attendanceMap[`${emp.id}_${toYMD(d)}`]).length;
                const salarioSemana = emp.salario * (diasPresente / 6);
                return (
                  <tr key={emp.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900 truncate max-w-[140px]">{emp.nombre}</div>
                      <div className="text-xs text-gray-400">{emp.puesto}</div>
                    </td>
                    {weekDates.map((d, i) => {
                      const ymd = toYMD(d);
                      const key = `${emp.id}_${ymd}`;
                      const presente = attendanceMap[key] ?? false;
                      return (
                        <td key={i} className="text-center px-3 py-3">
                          <button
                            onClick={() => toggleDay(emp.id, ymd)}
                            className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                              presente
                                ? "bg-green-100 text-green-700 hover:bg-green-200"
                                : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                            }`}
                            title={presente ? "Presente — click para marcar ausente" : "Ausente — click para marcar presente"}
                          >
                            {presente ? "✓" : "–"}
                          </button>
                        </td>
                      );
                    })}
                    <td className="text-center px-3 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        diasPresente === 6 ? "bg-green-100 text-green-700" :
                        diasPresente === 0 ? "bg-gray-100 text-gray-500" :
                                             "bg-yellow-100 text-yellow-700"
                      }`}>
                        {diasPresente}/6
                      </span>
                    </td>
                    <td className="text-right px-4 py-3 font-medium text-gray-900">
                      {formatCurrency(salarioSemana, "CRC")}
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
              <tr className="border-t border-gray-200 bg-gray-50">
                <td className="px-4 py-2 text-xs font-semibold text-gray-600" colSpan={8}>Total semana</td>
                <td className="text-right px-4 py-2 text-sm font-bold text-gray-900">
                  {formatCurrency(
                    empleados.reduce((sum, emp) => {
                      const dias = weekDates.filter(d => attendanceMap[`${emp.id}_${toYMD(d)}`]).length;
                      return sum + emp.salario * (dias / 6);
                    }, 0),
                    "CRC"
                  )}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* ── Add employee button ── */}
      <button
        onClick={() => setModal("add")}
        className="btn-secondary flex items-center gap-2 text-sm"
      >
        <Plus size={15} /> Agregar empleado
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
