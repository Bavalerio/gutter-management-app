"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { IdTipo } from "@/modules/clientes";
import { useSavingAction } from "@/hooks/useSavingAction";
import { translateApiError } from "@/lib/error-i18n";

export function NuevoClienteForm() {
  const t = useTranslations("clientes");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const router = useRouter();

  const [nombre,   setNombre]   = useState("");
  const [telefono, setTelefono] = useState("");
  const [email,    setEmail]    = useState("");
  const [pais,     setPais]     = useState<"CR" | "PA">("CR");
  const [idTipo,   setIdTipo]   = useState<IdTipo | "">("");
  const [idNumero, setIdNumero] = useState("");
  const [notas,    setNotas]    = useState("");
  const { saving, run } = useSavingAction();
  // Kept true (never reset) once a successful save starts navigating away,
  // so the button can't be re-enabled for a double-click during the route
  // transition - the component unmounts shortly after anyway.
  const [navigating, setNavigating] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) return;

    try {
      const res = await run(() =>
        fetch("/api/clientes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: nombre.trim(),
            telefono: telefono.trim() || undefined,
            email:    email.trim()    || undefined,
            pais,
            id_tipo:   idTipo   || undefined,
            id_numero: idNumero.trim() || undefined,
            notas:     notas.trim()   || undefined,
          }),
        })
      );

      if (res.ok) {
        // Set before the `res.json()` await below so the button stays
        // disabled through that gap instead of re-enabling between `run()`
        // resolving (saving -> false) and the navigation actually starting.
        setNavigating(true);
        const data = await res.json();
        toast.success(t("clienteGuardado"));
        router.push(`/clientes/${data.id}`);
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t("errorGuardar")));
      }
    } catch {
      toast.error(t("errorGuardar"));
    }
  }

  return (
    <div className="max-w-lg">
      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <div>
          <label className="label">{tc("nombre")} *</label>
          <input
            className="input"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            placeholder="Ej: Juan Pérez"
            required
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{tc("telefono")}</label>
            <input
              className="input"
              value={telefono}
              onChange={e => setTelefono(e.target.value)}
              placeholder="+506 8888-8888"
            />
          </div>
          <div>
            <label className="label">{t("email")}</label>
            <input
              className="input"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="cliente@ejemplo.com"
            />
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
              placeholder="1-2345-6789"
            />
          </div>
        </div>

        <div>
          <label className="label">{tc("notas")}</label>
          <textarea
            className="input h-20 resize-none"
            value={notas}
            onChange={e => setNotas(e.target.value)}
            placeholder="Dirección, referencias, observaciones…"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => router.back()} className="btn-secondary flex-1" disabled={saving || navigating}>
            {tc("cancelar")}
          </button>
          <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving || navigating}>
            {(saving || navigating) && <Loader2 size={16} className="animate-spin" />}
            {saving || navigating ? tc("guardando") : tc("guardar")}
          </button>
        </div>
      </form>
    </div>
  );
}
