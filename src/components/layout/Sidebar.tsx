"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Package, ShoppingCart, TrendingUp, Users, Settings, LogOut
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

const nav = [
  { href: "/dashboard",   label: "Inicio",      icon: LayoutDashboard },
  { href: "/inventario",  label: "Inventario",  icon: Package },
  { href: "/ventas",      label: "Ventas",      icon: ShoppingCart },
  { href: "/finanzas",    label: "Finanzas",    icon: TrendingUp },
  { href: "/personal",    label: "Personal",    icon: Users },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const sb = getSupabaseBrowserClient();
    await sb.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="hidden md:flex flex-col w-56 bg-white border-r border-gray-200 min-h-screen">
      <div className="px-4 py-5 border-b border-gray-100">
        <span className="text-base font-bold text-gray-900">Control Industrial</span>
        <p className="text-xs text-gray-400 mt-0.5">Hojalatería</p>
      </div>

      <nav className="flex-1 px-2 py-4 space-y-1">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              pathname === href || pathname.startsWith(href + "/")
                ? "bg-primary-50 text-primary-700"
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            )}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="px-2 py-4 border-t border-gray-100">
        <Link href="/configuracion" className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
          <Settings size={18} /> Configuración
        </Link>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 w-full mt-1"
        >
          <LogOut size={18} /> Salir
        </button>
      </div>
    </aside>
  );
}
