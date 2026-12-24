"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { UserProfile } from "@/modules/auth";
import { useSavingAction } from "@/hooks/useSavingAction";

export function ConfiguracionClient({ user }: { user: UserProfile }) {
  const t = useTranslations("configuracion");
  const tc = useTranslations("common");
  const [fullName, setFullName]       = useState(user.full_name ?? "");
  const [paisDefault, setPaisDefault] = useState(user.pais_default);
  const { saving, run } = useSavingAction();

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await run(() =>
        fetch("/api/auth/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ full_name: fullName, pais_default: paisDefault }),
        })
      );
      if (res.ok) toast.success("Perfil actualizado");
      else toast.error("Error al guardar el perfil");
    } catch {
      toast.error("Error al guardar el perfil");
    }
  }

  return (
    <div className="space-y-6 max-w-md">
      <div className="card p-6 space-y-4">
        <h2 className="font-medium text-gray-800">{t("perfil")}</h2>

        <div>
          <label className="label">{t("correo")}</label>
          <p className="text-sm text-gray-600 py-2">{user.email}</p>
        </div>

        <div>
          <label className="label">{t("rol")}</label>
          <p className="text-sm text-gray-600 py-2 capitalize">{user.role}</p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">{t("nombreCompleto")}</label>
            <input
              className="input"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Ej: Juan Pérez"
            />
          </div>
          <div>
            <label className="label">{t("paisDefault")}</label>
            <select className="input" value={paisDefault} onChange={e => setPaisDefault(e.target.value as "CR" | "PA")}>
              <option value="CR">{tc("costaRica")} (₡ CRC)</option>
              <option value="PA">{tc("panama")} ($ USD)</option>
            </select>
          </div>
          <button type="submit" className="btn-primary w-full inline-flex items-center justify-center gap-2" disabled={saving}>
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? tc("guardando") : t("guardarPerfil")}
          </button>
        </form>
      </div>

      {user.role === "admin" && (
        <div className="card p-6">
          <h2 className="font-medium text-gray-800 mb-3">{t("administracion")}</h2>
          <Link href="/configuracion/usuarios" className="btn-secondary text-sm inline-flex items-center gap-2">
            <Users size={16} /> {t("gestionarUsuarios")}
          </Link>
        </div>
      )}
    </div>
  );
}
