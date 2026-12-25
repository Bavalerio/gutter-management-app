"use client";

import { Sun, Moon, Monitor } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconButton } from "@/components/ui/IconButton";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import type { ThemePreference } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; icon: React.ElementType; labelKey: "claro" | "oscuro" | "sistema" }[] = [
  { value: "light", icon: Sun, labelKey: "claro" },
  { value: "dark", icon: Moon, labelKey: "oscuro" },
  { value: "system", icon: Monitor, labelKey: "sistema" },
];

export function ThemeToggle({ side = "top" }: { side?: "top" | "bottom" | "left" }) {
  const t = useTranslations("tema");
  const { preference, setTheme } = useTheme();

  return (
    <div role="group" aria-label={t("titulo")} className="inline-flex items-center gap-0.5 rounded-lg border border-gray-200 p-0.5">
      {OPTIONS.map(({ value, icon: Icon, labelKey }) => (
        <IconButton
          key={value}
          label={t(labelKey)}
          side={side}
          aria-pressed={preference === value}
          onClick={() => setTheme(value)}
          className={cn(
            "p-1.5 rounded-md transition-colors",
            preference === value ? "bg-primary-50 text-primary-700" : "text-gray-400 hover:text-gray-600"
          )}
        >
          <Icon size={14} />
        </IconButton>
      ))}
    </div>
  );
}
