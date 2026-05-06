"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

interface Profile {
  id: string;
  full_name: string | null;
  role: "admin" | "operario";
  pais_default: string;
  created_at: string;
}

export function UsuariosClient({ currentUserId }: { currentUserId: string }) {
  const t = useTranslations("usuarios");
  const tc = useTranslations("common");
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/users")
      .then(r => r.json())
      .then(data => { setUsers(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  async function changeRole(userId: string, role: "admin" | "operario") {
    setSaving(userId);
    const res = await fetch("/api/auth/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    setSaving(null);
    if (res.ok) {
      setUsers(u => u.map(p => p.id === userId ? { ...p, role } : p));
      toast.success(t("rolActualizado"));
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al actualizar");
    }
  }

  if (loading) {
    return <div className="card p-8 text-center text-gray-400 text-sm">{t("cargandoUsuarios")}</div>;
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {[t("usuario"), t("pais"), tc("estado"), t("miembroDesde"), ""].map((h, i) => (
                <th key={i} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-800">{u.full_name ?? t("sinNombre")}</div>
                  <div className="text-xs text-gray-400 font-mono">{u.id.slice(0, 16)}…</div>
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {u.pais_default === "CR" ? tc("costaRica") : tc("panama")}
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                    u.role === "admin"
                      ? "text-purple-700 bg-purple-50 border-purple-200"
                      : "text-gray-600 bg-gray-50 border-gray-200"
                  }`}>
                    {t(`roles.${u.role}`)}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(u.created_at).toLocaleDateString("es-CR")}
                </td>
                <td className="px-4 py-3 text-right">
                  {u.id !== currentUserId && (
                    <select
                      className="input text-xs py-1 h-7 px-2"
                      value={u.role}
                      disabled={saving === u.id}
                      onChange={e => changeRole(u.id, e.target.value as "admin" | "operario")}
                    >
                      <option value="operario">{t("roles.operario")}</option>
                      <option value="admin">{t("roles.admin")}</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
