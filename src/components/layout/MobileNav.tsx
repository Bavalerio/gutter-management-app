"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, ShoppingCart, TrendingUp, Users, FileText, Contact } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import type { UserRole } from "@/modules/auth";

type NavKey = "inicio" | "inventario" | "ventas" | "finanzas" | "personal" | "contratos" | "clientes";
type NavItem = { href: string; key: NavKey; icon: React.ElementType; adminOnly?: boolean };

const nav: NavItem[] = [
  { href: "/dashboard",  key: "inicio",     icon: LayoutDashboard, adminOnly: true },
  { href: "/inventario", key: "inventario", icon: Package },
  { href: "/ventas",     key: "ventas",     icon: ShoppingCart },
  { href: "/clientes",   key: "clientes",   icon: Contact },
  { href: "/finanzas",   key: "finanzas",   icon: TrendingUp, adminOnly: true },
  { href: "/personal",   key: "personal",   icon: Users, adminOnly: true },
  { href: "/contratos",  key: "contratos",  icon: FileText },
];

export function MobileNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const visibleNav = nav.filter(item => !item.adminOnly || role === "admin");

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 safe-bottom">
      <div className="flex">
        {visibleNav.map(({ href, key, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-2 text-xs font-medium transition-colors",
                active ? "text-primary-600" : "text-gray-400"
              )}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
              {t(key)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
