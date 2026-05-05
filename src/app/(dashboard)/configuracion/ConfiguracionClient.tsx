"use client";

import { useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { toast } from "sonner";
import type { UserProfile } from "@/modules/auth";

export function ConfiguracionClient({ user }: { user: UserProfile }) {
  const [fullName, setFullName]       = useState(user.full_name ?? "");
  const [paisDefault, setPaisDefault] = useState(user.pais_default);
  const [saving, setSaving]           = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, pais_default: paisDefault }),
    });
    setSaving(false);
    if (res.ok) toast.success("Perfil actualizado");
    else toast.error("Error al guardar el perfil");
  }

  return (
    <div className="space-y-6 max-w-md">
      <div className="card p-6 space-y-4">
        <h2 className="font-medium text-gray-800">Perfil</h2>

        <div>
          <label className="label">Correo electrónico</label>
          <p className="text-sm text-gray-600 py-2">{user.email}</p>
        </div>

        <div>
          <label className="label">Rol</label>
          <p className="text-sm text-gray-600 py-2 capitalize">{user.role}</p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">Nombre completo</label>
            <input
              className="input"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Ej: Juan Pérez"
            />
          </div>
          <div>
            <label className="label">País por defecto</label>
            <select className="input" value={paisDefault} onChange={e => setPaisDefault(e.target.value as "CR" | "PA")}>
              <option value="CR">Costa Rica (₡ CRC)</option>
              <option value="PA">Panamá ($ USD)</option>
            </select>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? "Guardando..." : "Guardar perfil"}
          </button>
        </form>
      </div>

      {user.role === "admin" && (
        <div className="card p-6">
          <h2 className="font-medium text-gray-800 mb-3">Administración</h2>
          <Link href="/configuracion/usuarios" className="btn-secondary text-sm inline-flex items-center gap-2">
            <Users size={16} /> Gestionar usuarios
          </Link>
        </div>
      )}
    </div>
  );
}
