"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, formatDate, paisLabel } from "@/lib/utils";
import type { Venta } from "@/modules/sales";

// ── Void modal ────────────────────────────────────────────────────────────────
function AnularModal({
  factura,
  onConfirm,
  onCancel,
}: {
  factura: string;
  onConfirm: (motivo: string) => void;
  onCancel: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-sm p-6 space-y-4 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <Ban size={18} className="text-red-500" />
          <h3 className="font-semibold text-gray-900">Anular factura {factura}</h3>
        </div>
        <p className="text-sm text-gray-500">
          Esta acción es irreversible. Se revertirá el stock y se registrará un egreso de
          compensación en finanzas.
        </p>
        <div>
          <label className="label">Motivo (requerido)</label>
          <textarea
            className="input h-20 resize-none"
            placeholder="Ej: Error en productos registrados, cliente canceló pedido..."
            value={motivo}
            onChange={e => setMotivo(e.target.value)}
            autoFocus
          />
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary flex-1">
            Cancelar
          </button>
          <button
            onClick={() => {
              if (!motivo.trim()) { toast.error("El motivo es obligatorio"); return; }
              onConfirm(motivo.trim());
            }}
            className="flex-1 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors"
          >
            Confirmar anulación
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function VentasClient({ ventas }: { ventas: Venta[] }) {
  const router = useRouter();
  const [voidTarget, setVoidTarget] = useState<Venta | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleVoid(motivo: string) {
    if (!voidTarget) return;
    setLoading(true);
    const res = await fetch(`/api/sales/${voidTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "void", motivo }),
    });
    setLoading(false);
    setVoidTarget(null);

    if (res.ok) {
      toast.success(`Factura ${voidTarget.numero_factura} anulada`);
      router.refresh();
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al anular");
    }
  }

  if (ventas.length === 0) {
    return (
      <div className="card p-12 text-center text-gray-400 text-sm">
        No hay ventas registradas aún.
      </div>
    );
  }

  return (
    <>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {["Factura", "Fecha", "Cliente", "País", "Total", "Moneda", "Estado", ""].map(h => (
                  <th
                    key={h}
                    className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ventas.map(v => (
                <tr
                  key={v.id}
                  className={`border-b border-gray-100 ${v.anulada ? "opacity-50" : "hover:bg-gray-50"}`}
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/ventas/${v.id}`}
                      className="font-mono font-medium text-primary-600 hover:underline"
                    >
                      {v.numero_factura}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <Link href={`/ventas/${v.id}`} className="block">{formatDate(v.fecha)}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/ventas/${v.id}`} className="block">
                      {v.cliente_nombre ?? <span className="text-gray-400">—</span>}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <Link href={`/ventas/${v.id}`} className="block">{paisLabel(v.pais)}</Link>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-900">
                    <Link href={`/ventas/${v.id}`} className="block">
                      {formatCurrency(v.total, v.moneda)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="badge-success">{v.moneda}</span>
                  </td>
                  <td className="px-4 py-3">
                    {v.anulada ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                        <Ban size={10} /> Anulada
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-xs font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                        Activa
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!v.anulada && (
                      <button
                        onClick={() => setVoidTarget(v)}
                        className="text-xs text-red-500 hover:text-red-700 hover:underline transition-colors"
                        title="Anular factura"
                      >
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {voidTarget && (
        <AnularModal
          factura={voidTarget.numero_factura}
          onConfirm={loading ? () => {} : handleVoid}
          onCancel={() => setVoidTarget(null)}
        />
      )}
    </>
  );
}
