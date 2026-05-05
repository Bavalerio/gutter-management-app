"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, ShoppingCart, TrendingUp, Users, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/modules/auth";

const nav = [
  { href: "/dashboard",  label: "Inicio",     icon: LayoutDashboard },
  { href: "/inventario", label: "Inventario", icon: Package },
  { href: "/ventas",     label: "Ventas",     icon: ShoppingCart },
  { href: "/finanzas",   label: "Finanzas",   icon: TrendingUp, adminOnly: true },
  { href: "/personal",   label: "Personal",   icon: Users },
  { href: "/contratos",  label: "Contratos",  icon: FileText },
];

export function MobileNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const visibleNav = nav.filter(item => !item.adminOnly || role === "admin");

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 safe-bottom">
      <div className="flex">
        {visibleNav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-2 text-xs font-medium transition-colors",
                active ? "text-primary-600" : "text-gray-400"
              )}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
