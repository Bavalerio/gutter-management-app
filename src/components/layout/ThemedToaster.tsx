"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/hooks/useTheme";

export function ThemedToaster() {
  const { dark } = useTheme();
  return <Toaster position="top-right" richColors theme={dark ? "dark" : "light"} />;
}
