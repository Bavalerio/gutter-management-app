"use client";

import { useState } from "react";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/modules/auth";

function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export function ConfiguracionClient({ user }: { user: UserProfile }) {
  const [fullName, setFullName]       = useState(user.full_name ?? "");
  const [paisDefault, setPaisDefault] = useState(user.pais_default);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd]         = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [savingPwd, setSavingPwd]   = useState(false);

  const pwdDays = daysSince(user.last_password_change);
  const pwdExpired = pwdDays !== null && pwdDays >= 90;
  const pwdWarn    = pwdDays !== null && pwdDays >= 75 && !pwdExpired;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, pais_default: paisDefault }),
    });
    setSavingProfile(false);
    if (res.ok) toast.success("Perfil actualizado");
    else toast.error("Error al guardar el perfil");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd !== confirmPwd) { toast.error("Las contraseñas no coinciden"); return; }
    if (newPwd.length < 8)     { toast.error("La contraseña debe tener al menos 8 caracteres"); return; }

    setSavingPwd(true);
    const sb = getSupabaseBrowserClient();

    // Verify current password by re-signing in
    const { error: signInError } = await sb.auth.signInWithPassword({
      email: user.email,
      password: currentPwd,
    });
    if (signInError) {
      toast.error("Contraseña actual incorrecta");
      setSavingPwd(false);
      return;
    }

    const { error } = await sb.auth.updateUser({ password: newPwd });
    if (error) {
      toast.error(error.message);
      setSavingPwd(false);
      return;
    }

    // Record the change for 90-day tracking
    await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password_changed: true }),
    });

    setCurrentPwd(""); setNewPwd(""); setConfirmPwd("");
    setSavingPwd(false);
    toast.success("Contraseña actualizada correctamente");
  }

  return (
    <div className="space-y-6 max-w-md">

      {/* ── Alerta de contraseña ── */}
      {pwdExpired && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
          <strong>Contraseña vencida.</strong> Han pasado {pwdDays} días desde la última actualización. Por seguridad, cámbiala ahora.
        </div>
      )}
      {pwdWarn && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-800">
          Tu contraseña vence en {90 - pwdDays!} días. Se recomienda actualizarla pronto.
        </div>
      )}

      {/* ── Perfil ── */}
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

        <form onSubmit={handleSaveProfile} className="space-y-4">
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
          <button type="submit" className="btn-primary w-full" disabled={savingProfile}>
            {savingProfile ? "Guardando..." : "Guardar perfil"}
          </button>
        </form>
      </div>

      {/* ── Seguridad ── */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium text-gray-800">Seguridad</h2>
          {pwdDays !== null && (
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${
              pwdExpired ? "bg-red-100 text-red-700" :
              pwdWarn    ? "bg-yellow-100 text-yellow-700" :
                           "bg-green-100 text-green-700"
            }`}>
              {pwdExpired ? `Vencida hace ${pwdDays - 90}d` : `Actualizada hace ${pwdDays}d`}
            </span>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="label">Contraseña actual</label>
            <input
              type="password" className="input"
              value={currentPwd}
              onChange={e => setCurrentPwd(e.target.value)}
              required autoComplete="current-password"
            />
          </div>
          <div>
            <label className="label">Nueva contraseña</label>
            <input
              type="password" className="input"
              value={newPwd}
              onChange={e => setNewPwd(e.target.value)}
              required minLength={8} autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
            />
          </div>
          <div>
            <label className="label">Confirmar nueva contraseña</label>
            <input
              type="password" className="input"
              value={confirmPwd}
              onChange={e => setConfirmPwd(e.target.value)}
              required autoComplete="new-password"
            />
          </div>
          <button type="submit" className="btn-secondary w-full" disabled={savingPwd}>
            {savingPwd ? "Actualizando..." : "Cambiar contraseña"}
          </button>
        </form>
      </div>

    </div>
  );
}
