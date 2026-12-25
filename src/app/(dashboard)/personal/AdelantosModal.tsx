"use client";

import { useState } from "react";
import { X, Pencil, Trash2, Plus, AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";
import type { Empleado } from "@/modules/personal/types";
import type { Adelanto } from "@/modules/personal/types";
import { useSavingAction } from "@/hooks/useSavingAction";
import { IconButton } from "@/components/ui/IconButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { translateApiError } from "@/lib/error-i18n";

// ── Advances modal ───────────────────────────────────────────────────────────
// Lists the employee's advances for the currently displayed week and lets the
// admin add/edit/delete them, reusing the EmpleadoModal visual pattern
// (card w-full max-w-md, .label/.input, btn-secondary/btn-primary footer).

interface AdelantosModalProps {
  empleado: Empleado;
  /** This employee's advances within [weekStart, weekEnd], as currently known. */
  adelantos: Adelanto[];
  /**
   * True when the week's advances failed to load. `adelantos` is then an
   * empty placeholder, not a confirmed "no advances" — the list must say so
   * instead of implying there genuinely are none.
   */
  loadError?: boolean;
  /**
   * True while the week's advances are still being fetched (first load, or
   * after navigating to a different week). Same deal as `loadError`:
   * `adelantos` is an empty placeholder, not a confirmed "no advances" yet.
   */
  loading?: boolean;
  /** Monday of the displayed week, YYYY-MM-DD. */
  weekStart: string;
  /** Saturday of the displayed week, YYYY-MM-DD. */
  weekEnd: string;
  onClose: () => void;
  /** Called after a successful create/update/delete so the caller can revalidate. */
  onChanged: () => void;
}

type FormState = "list" | "add" | Adelanto;

export function AdelantosModal({ empleado, adelantos, loadError, loading, weekStart, weekEnd, onClose, onChanged }: AdelantosModalProps) {
  const t = useTranslations("personal");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const [form, setForm] = useState<FormState>("list");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  // Lifted here (rather than inside AdelantoForm) so the modal's own close
  // button can also be disabled while the nested form is mid-save.
  const { saving, run } = useSavingAction();

  async function handleDelete(id: string) {
    const res = await fetch("/api/adelantos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setDeleteId(null);
    if (res.ok) {
      toast.success(t("adelantoEliminado"));
      onChanged();
    } else {
      const j = await res.json().catch(() => ({}));
      toast.error(translateApiError(te, j, t("errorAdelanto")));
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">{t("adelantos")} — {empleado.nombre}</h2>
          <IconButton label={tc("cerrar")} side="bottom" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" disabled={saving}><X size={18} /></IconButton>
        </div>

        {form === "list" && (
          <>
            {loadError && (
              <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3 flex items-center gap-2">
                <AlertTriangle size={14} className="shrink-0" />
                {t("adelantosNoConfirmados")}
              </p>
            )}
            {loading && !loadError && (
              <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 mb-3">
                {t("cargandoAdelantos")}
              </p>
            )}
            {adelantos.length === 0 ? (
              loadError || loading ? null : <p className="text-sm text-gray-400 py-4 text-center">{t("sinAdelantos")}</p>
            ) : (
              <ul className="space-y-2 mb-4">
                {adelantos.map(a => (
                  <li key={a.id} className="flex items-center justify-between border border-gray-100 rounded-lg px-3 py-2">
                    <div className="min-w-0">
                      {/* The advance's own currency, not the employee's current one: an
                          employee's currency can change after an advance was recorded, but
                          the advance itself always stays denominated in whatever it was
                          created in. */}
                      <div className="font-medium text-gray-900 text-sm">{formatCurrency(a.monto, a.moneda)}</div>
                      <div className="text-xs text-gray-400 truncate">{a.fecha}{a.nota ? ` · ${a.nota}` : ""}</div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <IconButton
                        label={tc("editar")}
                        onClick={() => setForm(a)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                      ><Pencil size={13} /></IconButton>
                      <IconButton
                        label={tc("eliminar")}
                        onClick={() => setDeleteId(a.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                      ><Trash2 size={13} /></IconButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <button onClick={() => setForm("add")} className="btn-secondary flex items-center gap-2 text-sm w-full justify-center">
              <Plus size={15} /> {t("nuevoAdelanto")}
            </button>
          </>
        )}

        {form !== "list" && (
          <AdelantoForm
            empleado={empleado}
            initial={form === "add" ? undefined : form}
            weekStart={weekStart}
            weekEnd={weekEnd}
            saving={saving}
            run={run}
            onCancel={() => setForm("list")}
            onSaved={() => { onChanged(); onClose(); }}
          />
        )}
      </div>

      {deleteId && (
        <ConfirmDialog
          title={t("eliminarAdelantoTitulo")}
          description={t("confirmarEliminarAdelanto")}
          confirmLabel={tc("eliminar")}
          onConfirm={() => handleDelete(deleteId)}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}

// ── Advance create/edit form ─────────────────────────────────────────────────

interface AdelantoFormProps {
  empleado: Empleado;
  initial?: Adelanto;
  weekStart: string;
  weekEnd: string;
  saving: boolean;
  run: ReturnType<typeof useSavingAction>["run"];
  onCancel: () => void;
  onSaved: () => void;
}

/** Exported for unit testing the local-date boundary logic in isolation. */
export function defaultFecha(weekStart: string, weekEnd: string): string {
  // `date-fns`'s `format` reads the Date's local calendar fields, unlike
  // `toISOString().slice(0, 10)` which is UTC-based: in a negative UTC
  // offset zone (e.g. Costa Rica, UTC-6) the UTC date rolls over to
  // tomorrow starting at 6pm local time, which would wrongly default the
  // advance to a date outside the displayed week in the evening.
  const today = format(new Date(), "yyyy-MM-dd");
  return today >= weekStart && today <= weekEnd ? today : weekStart;
}

function AdelantoForm({ empleado, initial, weekStart, weekEnd, saving, run, onCancel, onSaved }: AdelantoFormProps) {
  const t = useTranslations("personal");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const [monto, setMonto] = useState(String(initial?.monto ?? ""));
  const [fecha, setFecha] = useState(initial?.fecha ?? defaultFecha(weekStart, weekEnd));
  const [nota, setNota] = useState(initial?.nota ?? "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const montoNum = parseFloat(monto);
    if (!montoNum || montoNum <= 0) {
      toast.error(t("montoInvalido"));
      return;
    }
    // The API does not enforce week membership, so we validate it here: an
    // advance dated outside the displayed week would silently not affect the
    // totals the admin is looking at.
    if (fecha < weekStart || fecha > weekEnd) {
      toast.error(t("fechaFueraDeSemana"));
      return;
    }

    const body = initial
      ? { id: initial.id, data: { monto: montoNum, fecha, nota: nota.trim() || null } }
      : { personal_id: empleado.id, monto: montoNum, fecha, nota: nota.trim() || null };

    try {
      const res = await run(() =>
        fetch("/api/adelantos", {
          method: initial ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      );

      if (res.ok) {
        toast.success(initial ? t("adelantoActualizado") : t("adelantoRegistrado"));
        onSaved();
      } else {
        const j = await res.json().catch(() => ({}));
        toast.error(translateApiError(te, j, t("errorAdelanto")));
      }
    } catch {
      toast.error(t("errorAdelanto"));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label">{tc("monto")}</label>
        <input className="input" type="number" min="0" step="0.01" value={monto} onChange={e => setMonto(e.target.value)} placeholder="0.00" required />
      </div>
      <div>
        <label className="label">{tc("fecha")}</label>
        <input className="input" type="date" min={weekStart} max={weekEnd} value={fecha} onChange={e => setFecha(e.target.value)} required />
      </div>
      <div>
        <label className="label">{t("notaOpcional")}</label>
        <input className="input" value={nota} onChange={e => setNota(e.target.value)} placeholder={t("notaOpcional")} />
      </div>
      <div className="flex gap-2 pt-2">
        <button type="button" onClick={onCancel} className="btn-secondary flex-1" disabled={saving}>{tc("cancelar")}</button>
        <button type="submit" className="btn-primary flex-1 flex items-center justify-center gap-2" disabled={saving}>
          {saving && <Loader2 size={14} className="animate-spin" />}
          {saving ? tc("guardando") : tc("guardar")}
        </button>
      </div>
    </form>
  );
}
