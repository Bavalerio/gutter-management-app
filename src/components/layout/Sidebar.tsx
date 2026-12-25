"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Package, ShoppingCart, TrendingUp, Users, FileText, Settings, LogOut, Contact
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useClerk } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";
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

export function Sidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const t = useTranslations("nav");

  function handleLogout() {
    signOut(() => router.push("/sign-in"));
  }

  const visibleNav = nav.filter(item => !item.adminOnly || role === "admin");

  return (
    <aside className="hidden md:flex flex-col w-56 bg-surface border-r border-gray-200 min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between">
        <Image
          src="/dsvalerio-logo-01.svg"
          alt="DS Valerio"
          width={220}
          height={140}
          className="h-10 w-auto object-contain dark:brightness-0 dark:invert"
          priority
        />
        <LanguageSwitcher />
      </div>

      <nav className="flex-1 px-2 py-4 space-y-1">
        {visibleNav.map(({ href, key, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              pathname === href || pathname.startsWith(href + "/")
                ? "bg-primary-50 text-primary-700"
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            )}
          >
            <Icon size={18} />
            {t(key)}
          </Link>
        ))}
      </nav>

      <div className="px-2 py-4 border-t border-gray-100">
        <div className="px-3 pb-3 flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">{t("tema")}</span>
          <ThemeToggle side="top" />
        </div>
        <Link href="/configuracion" prefetch={false} className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
          <Settings size={18} /> {t("configuracion")}
        </Link>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 w-full mt-1"
        >
          <LogOut size={18} /> {t("salir")}
        </button>
      </div>
    </aside>
  );
}
