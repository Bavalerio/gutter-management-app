"use client";

import { useLocale } from "next-intl";
import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";

const LOCALES = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
] as const;

export function LanguageSwitcher() {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  async function selectLocale(next: string) {
    if (next === locale) { setOpen(false); return; }
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    });
    window.location.reload();
  }

  const current = LOCALES.find(l => l.code === locale) ?? LOCALES[0];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1 text-xs font-medium px-2 py-1 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors"
        title="Cambiar idioma / Change language"
      >
        <span className="uppercase">{current.code}</span>
        <ChevronDown size={11} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-surface border border-gray-200 rounded-lg shadow-lg z-50 min-w-[120px] py-1">
          {LOCALES.map(l => (
            <button
              key={l.code}
              onClick={() => selectLocale(l.code)}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 flex items-center gap-2 transition-colors ${
                locale === l.code ? "font-semibold text-primary-600" : "text-gray-700"
              }`}
            >
              <span className="font-mono text-[10px] text-gray-400 uppercase w-5">{l.code}</span>
              {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
