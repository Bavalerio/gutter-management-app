"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { Cliente, IdTipo } from "@/modules/clientes";
import { useSavingAction } from "@/hooks/useSavingAction";

export function ClienteDetailClient({ cliente }: { cliente: Cliente }) {
  const t = useTranslations("clientes");
  const tc = useTranslations("common");
  const router = useRouter();

  const [nombre,    setNombre]    = useState(cliente.nombre);
  const [telefono,  setTelefono]  = useState(cliente.telefono ?? "");
  const [email,     setEmail]     = useState(cliente.email    ?? "");
  const [pais,      setPais]      = useState(cliente.pais);
  const [idTipo,    setIdTipo]    = useState<IdTipo | "">(cliente.id_tipo ?? "");
  const [idNumero,  setIdNumero]  = useState(cliente.id_numero  ?? "");
  const [notas,     setNotas]     = useState(cliente.notas      ?? "");
  const { saving, run } = useSavingAction();

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) return;

    try {
      const res = await run(() =>
        fetch(`/api/clientes/${cliente.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: nombre.trim(),
            telefono: telefono.trim() || null,
            email:    email.trim()    || null,
            pais,
            id_tipo:   idTipo  || null,
            id_numero: idNumero.trim() || null,
            notas:     notas.trim()   || null,
          }),
        })
      );

      if (res.ok) {
        toast.success(t("clienteGuardado"));
        router.refresh();
      } else {
        toast.error(t("errorGuardar"));
      }
    } catch {
      toast.error(t("errorGuardar"));
    }
  }

  return (
    <div className="max-w-lg">
      <form onSubmit={handleSave} className="card p-6 space-y-4">
        <div>
          <label className="label">{tc("nombre")} *</label>
          <input
            className="input"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{tc("telefono")}</label>
            <input className="input" value={telefono} onChange={e => setTelefono(e.target.value)} />
          </div>
          <div>
            <label className="label">{t("email")}</label>
            <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
        </div>

        <div>
          <label className="label">{tc("pais")}</label>
          <select className="input" value={pais} onChange={e => setPais(e.target.value as "CR" | "PA")}>
            <option value="CR">{tc("costaRica")}</option>
            <option value="PA">{tc("panama")}</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t("idTipo")}</label>
            <select className="input" value={idTipo} onChange={e => setIdTipo(e.target.value as IdTipo | "")}>
              <option value="">—</option>
              <option value="cedula">{t("cedula")}</option>
              <option value="ruc">{t("ruc")}</option>
              <option value="pasaporte">{t("pasaporte")}</option>
            </select>
          </div>
          <div>
            <label className="label">{t("idNumero")}</label>
            <input
              className="input"
              value={idNumero}
              onChange={e => setIdNumero(e.target.value)}
              disabled={!idTipo}
            />
          </div>
        </div>

        <div>
          <label className="label">{tc("notas")}</label>
          <textarea
            className="input h-20 resize-none"
            value={notas}
            onChange={e => setNotas(e.target.value)}
          />
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={() => router.push("/clientes")} className="btn-secondary flex-1" disabled={saving}>
            {tc("cancelar")}
          </button>
          <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving}>
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? tc("guardando") : tc("guardar")}
          </button>
        </div>
      </form>
    </div>
  );
}
