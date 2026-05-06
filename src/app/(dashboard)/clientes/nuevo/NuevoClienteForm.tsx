"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { IdTipo } from "@/modules/clientes";

export function NuevoClienteForm() {
  const t = useTranslations("clientes");
  const tc = useTranslations("common");
  const router = useRouter();

  const [nombre,   setNombre]   = useState("");
  const [telefono, setTelefono] = useState("");
  const [email,    setEmail]    = useState("");
  const [pais,     setPais]     = useState<"CR" | "PA">("CR");
  const [idTipo,   setIdTipo]   = useState<IdTipo | "">("");
  const [idNumero, setIdNumero] = useState("");
  const [notas,    setNotas]    = useState("");
  const [saving,   setSaving]   = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);

    const res = await fetch("/api/clientes", {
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
    });

    setSaving(false);
    if (res.ok) {
      const data = await res.json();
      toast.success(t("clienteGuardado"));
      router.push(`/clientes/${data.id}`);
    } else {
      const j = await res.json();
      toast.error(j.error ?? t("errorGuardar"));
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
          <button type="button" onClick={() => router.back()} className="btn-secondary flex-1">
            {tc("cancelar")}
          </button>
          <button type="submit" className="btn-primary flex-1" disabled={saving}>
            {saving ? tc("guardando") : tc("guardar")}
          </button>
        </div>
      </form>
    </div>
  );
}
