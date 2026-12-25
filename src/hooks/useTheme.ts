"use client";

import { useSyncExternalStore } from "react";
import { isDark, readPreference, setPreference, subscribe, type ThemePreference } from "@/lib/theme";

export function useTheme(): { preference: ThemePreference; dark: boolean; setTheme: (p: ThemePreference) => void } {
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system" as ThemePreference);
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return { preference, dark, setTheme: setPreference };
}
