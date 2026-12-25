"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, X, Pencil, UserX } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconButton } from "@/components/ui/IconButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { Cliente } from "@/modules/clientes";

const PAIS_LABEL: Record<string, string> = { CR: "Costa Rica", PA: "Panamá" };

export function ClientesClient({ clientes: initial }: { clientes: Cliente[] }) {
  const t = useTranslations("clientes");
  const tc = useTranslations("common");
  const [clientes, setClientes] = useState(initial);
  const [q, setQ] = useState("");
  const [deactivating, setDeactivating] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Cliente | null>(null);

  const filtered = q.trim()
    ? clientes.filter(c =>
        c.nombre.toLowerCase().includes(q.toLowerCase()) ||
        c.telefono?.toLowerCase().includes(q.toLowerCase()) ||
        c.email?.toLowerCase().includes(q.toLowerCase()) ||
        c.id_numero?.toLowerCase().includes(q.toLowerCase())
      )
    : clientes;

  async function handleDeactivate(cliente: Cliente) {
    setDeactivating(cliente.id);
    const res = await fetch(`/api/clientes/${cliente.id}`, { method: "DELETE" });
    setDeactivating(null);
    setDeactivateTarget(null);
    if (res.ok) {
      setClientes(prev => prev.filter(c => c.id !== cliente.id));
      toast.success(t("desactivado"));
    } else {
      toast.error(t("errorDesactivar"));
    }
  }

  return (
    <div>
      {/* Search bar */}
      <div className="card p-3 mb-4 flex gap-2 items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input text-sm h-9 pl-7 pr-8 w-full"
            placeholder={t("buscarCliente")}
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          {q && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2">
              <IconButton label={tc("limpiarBusqueda")} side="bottom" onClick={() => setQ("")} className="text-gray-400 hover:text-gray-600">
                <X size={14} />
              </IconButton>
            </span>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-12 text-center text-gray-400 text-sm">
          {q ? tc("sinResultados") : t("sinClientes")}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[tc("nombre"), tc("telefono"), "Email", tc("pais"), t("idTipo"), ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link href={`/clientes/${c.id}`} className="font-medium text-gray-900 hover:text-primary-600 transition-colors">
                        {c.nombre}
                      </Link>
                      {c.notas && (
                        <p className="text-xs text-gray-400 truncate max-w-[200px]">{c.notas}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{c.telefono ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3 text-gray-600">{c.email ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3 text-gray-500">{PAIS_LABEL[c.pais] ?? c.pais}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {c.id_tipo ? (
                        <span className="text-xs">
                          {c.id_tipo.toUpperCase()} {c.id_numero}
                        </span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Tooltip label={t("verEditarCliente")}>
                          <Link
                            href={`/clientes/${c.id}`}
                            className="p-1.5 text-gray-400 hover:text-primary-600 rounded transition-colors"
                            aria-label={t("verEditarCliente")}
                          >
                            <Pencil size={15} />
                          </Link>
                        </Tooltip>
                        <Tooltip label={t("desactivarCliente")}>
                          <button
                            onClick={() => setDeactivateTarget(c)}
                            disabled={deactivating === c.id}
                            className="p-1.5 text-gray-400 hover:text-red-500 rounded transition-colors disabled:opacity-50"
                            aria-label={t("desactivarCliente")}
                          >
                            <UserX size={15} />
                          </button>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {deactivateTarget && (
        <ConfirmDialog
          title={t("desactivarTitulo", { nombre: deactivateTarget.nombre })}
          description={t("desactivarDesc")}
          confirmLabel={t("desactivarConfirmar")}
          loading={deactivating === deactivateTarget.id}
          onConfirm={() => handleDeactivate(deactivateTarget)}
          onCancel={() => setDeactivateTarget(null)}
        />
      )}
    </div>
  );
}
