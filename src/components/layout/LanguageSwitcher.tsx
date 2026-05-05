"use client";

import { useLocale } from "next-intl";

export function LanguageSwitcher() {
  const locale = useLocale();

  async function toggle() {
    const next = locale === "es" ? "en" : "es";
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    });
    window.location.reload();
  }

  return (
    <button
      onClick={toggle}
      className="text-xs font-medium px-2 py-1 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors uppercase"
      title="Cambiar idioma / Change language"
    >
      {locale === "es" ? "EN" : "ES"}
    </button>
  );
}
