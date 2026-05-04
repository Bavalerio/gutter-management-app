"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, formatDate, paisLabel, cn } from "@/lib/utils";
import type { Transaction } from "@/modules/finance";
import type { Moneda, Pais } from "@/modules/sales";

interface Props {
  transactions: Transaction[];
  userId: string;
}

export function FinanzasClient({ transactions, userId }: Props) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);

  void userId;

  return (
    <div>
      <div className="flex justify-end mb-4">
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={16} /> Registrar movimiento
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="card p-12 text-center text-gray-400 text-sm">
          No hay transacciones registradas.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {["Fecha", "Tipo", "Descripción", "Categoría", "País", "Monto"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-gray-50 border-b border-gray-100">
                    <td className="px-4 py-3 text-gray-600">{formatDate(tx.fecha)}</td>
                    <td className="px-4 py-3">
                      <span className={tx.tipo === "ingreso" ? "badge-success" : "badge-danger"}>
                        {tx.tipo}
                      </span>
                    </td>
                    <td className="px-4 py-3">{tx.descripcion}</td>
                    <td className="px-4 py-3 text-gray-500">{tx.categoria ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-500">{paisLabel(tx.pais)}</td>
                    <td className={cn("px-4 py-3 font-semibold", tx.tipo === "ingreso" ? "text-green-700" : "text-red-600")}>
                      {tx.tipo === "egreso" ? "-" : "+"}{formatCurrency(tx.monto, tx.moneda)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <TransactionModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); router.refresh(); }} />
      )}
    </div>
  );
}

function TransactionModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [tipo, setTipo] = useState<"ingreso" | "egreso">("egreso");
  const [monto, setMonto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("CRC");
  const [pais, setPais] = useState<Pais>("CR");

  const egresoCategorias = ["Materiales", "Combustible", "Herramientas", "Transporte", "Alimentación", "Otro"];
  const ingresoCategorias = ["Servicio instalación", "Venta directa", "Anticipo", "Otro"];
  const categorias = tipo === "egreso" ? egresoCategorias : ingresoCategorias;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!monto || !descripcion) return;
    setSaving(true);

    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo, monto: parseFloat(monto), descripcion, categoria: categoria || undefined, moneda, pais }),
    });

    setSaving(false);
    if (res.ok) {
      toast.success("Movimiento registrado");
      onSaved();
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al guardar");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-sm p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">Registrar movimiento</h2>
          <button onClick={onClose}><X size={18} className="text-gray-400" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Tipo</label>
            <div className="flex gap-2">
              {(["egreso", "ingreso"] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipo(t)}
                  className={cn(
                    "flex-1 py-2 rounded-lg border text-sm font-medium transition-colors",
                    tipo === t
                      ? t === "egreso" ? "bg-red-50 border-red-300 text-red-700" : "bg-green-50 border-green-300 text-green-700"
                      : "border-gray-200 text-gray-500"
                  )}
                >
                  {t === "egreso" ? "Egreso" : "Ingreso"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Monto</label>
            <input type="number" step="0.01" min="0.01" className="input" value={monto} onChange={e => setMonto(e.target.value)} required />
          </div>

          <div>
            <label className="label">Descripción</label>
            <input className="input" value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Compra de tornillos…" required />
          </div>

          <div>
            <label className="label">Categoría</label>
            <select className="input" value={categoria} onChange={e => setCategoria(e.target.value)}>
              <option value="">Sin categoría</option>
              {categorias.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">País</label>
              <select className="input" value={pais} onChange={e => setPais(e.target.value as Pais)}>
                <option value="CR">Costa Rica</option>
                <option value="PA">Panamá</option>
              </select>
            </div>
            <div>
              <label className="label">Moneda</label>
              <select className="input" value={moneda} onChange={e => setMoneda(e.target.value as Moneda)}>
                <option value="CRC">₡ CRC</option>
                <option value="USD">$ USD</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? "Guardando..." : "Registrar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
