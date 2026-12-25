"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Package, ShoppingCart, TrendingUp, Users, FileText, Contact,
  LogOut, MoreHorizontal, Settings, X, Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { useClerk } from "@clerk/nextjs";
import { useState } from "react";
import type { UserRole } from "@/modules/auth";
import { ThemeToggle } from "./ThemeToggle";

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

const ADMIN_BAR_KEYS: NavKey[]    = ["inicio", "inventario", "ventas", "clientes"];
const ADMIN_DRAWER_KEYS: NavKey[] = ["finanzas", "personal", "contratos"];
const MEMBER_BAR_KEYS: NavKey[]   = ["inventario", "ventas", "clientes", "contratos"];

const LOCALES = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
] as const;

async function changeLocale(next: string, current: string) {
  if (next === current) return;
  await fetch("/api/locale", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale: next }),
  });
  window.location.reload();
}

function LanguageRow({ label }: { label: string }) {
  const locale = useLocale();
  return (
    <div className="flex items-center gap-3 px-3 py-3">
      <Globe size={20} className="text-gray-400 shrink-0" />
      <span className="text-sm font-medium text-gray-600 flex-1">{label}</span>
      <div className="flex gap-1">
        {LOCALES.map(l => (
          <button
            key={l.code}
            onClick={() => changeLocale(l.code, locale)}
            className={cn(
              "px-2.5 py-1 rounded text-xs font-semibold uppercase transition-colors",
              locale === l.code
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            )}
          >
            {l.code}
          </button>
        ))}
      </div>
    </div>
  );
}

function MoreDrawer({
  open,
  onClose,
  drawerItems,
  onLogout,
  t,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  drawerItems: NavItem[];
  onLogout: () => void;
  t: ReturnType<typeof useTranslations<"nav">>;
  pathname: string;
}) {
  return (
    <>
      {open && (
        <div className="md:hidden fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      )}
      <div
        className={cn(
          "md:hidden fixed bottom-0 left-0 right-0 bg-surface rounded-t-2xl z-50 transition-transform duration-300 safe-bottom",
          open ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <span className="text-sm font-semibold text-gray-700">{t("mas")}</span>
          <button onClick={onClose} className="p-1 text-gray-400">
            <X size={20} />
          </button>
        </div>
        <div className="px-4 py-3 space-y-1">
          {drawerItems.map(({ href, key, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors",
                  active ? "bg-primary-50 text-primary-700" : "text-gray-600 hover:bg-gray-50"
                )}
              >
                <Icon size={20} />
                {t(key)}
              </Link>
            );
          })}
          <Link
            href="/configuracion"
            prefetch={false}
            onClick={onClose}
            className={cn(
              "flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors",
              pathname === "/configuracion" ? "bg-primary-50 text-primary-700" : "text-gray-600 hover:bg-gray-50"
            )}
          >
            <Settings size={20} />
            {t("configuracion")}
          </Link>
          <div className="rounded-lg hover:bg-gray-50">
            <LanguageRow label={t("idioma")} />
          </div>
          <div className="flex items-center justify-between px-3 py-2 text-sm font-medium text-gray-600">
            <span>{t("tema")}</span>
            <ThemeToggle side="top" />
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 w-full"
          >
            <LogOut size={20} />
            {t("salir")}
          </button>
        </div>
      </div>
    </>
  );
}

export function MobileNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const t = useTranslations("nav");
  const [moreOpen, setMoreOpen] = useState(false);

  function handleLogout() {
    signOut(() => router.push("/sign-in"));
  }

  if (role === "admin") {
    const barItems    = nav.filter(item => ADMIN_BAR_KEYS.includes(item.key));
    const drawerItems = nav.filter(item => ADMIN_DRAWER_KEYS.includes(item.key));
    const drawerActive = drawerItems.some(
      item => pathname === item.href || pathname.startsWith(item.href + "/")
    );

    return (
      <>
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-gray-200 z-40 safe-bottom">
          <div className="flex">
            {barItems.map(({ href, key, icon: Icon }) => {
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
            <button
              onClick={() => setMoreOpen(true)}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-2 text-xs font-medium transition-colors",
                (moreOpen || drawerActive) ? "text-primary-600" : "text-gray-400"
              )}
            >
              <MoreHorizontal size={20} strokeWidth={(moreOpen || drawerActive) ? 2.5 : 1.8} />
              {t("mas")}
            </button>
          </div>
        </nav>
        <MoreDrawer
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          drawerItems={drawerItems}
          onLogout={handleLogout}
          t={t}
          pathname={pathname}
        />
      </>
    );
  }

  // Member: 4 nav items + Más (drawer has language + config + logout)
  const barItems    = nav.filter(item => MEMBER_BAR_KEYS.includes(item.key));
  const drawerActive = false;

  return (
    <>
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-gray-200 z-40 safe-bottom">
        <div className="flex">
          {barItems.map(({ href, key, icon: Icon }) => {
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
          <button
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex-1 flex flex-col items-center gap-1 py-2 text-xs font-medium transition-colors",
              (moreOpen || drawerActive) ? "text-primary-600" : "text-gray-400"
            )}
          >
            <MoreHorizontal size={20} strokeWidth={(moreOpen || drawerActive) ? 2.5 : 1.8} />
            {t("mas")}
          </button>
        </div>
      </nav>
      <MoreDrawer
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        drawerItems={[]}
        onLogout={handleLogout}
        t={t}
        pathname={pathname}
      />
    </>
  );
}
