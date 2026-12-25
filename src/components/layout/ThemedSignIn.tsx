"use client";

import { SignIn } from "@clerk/nextjs";
import { useTheme } from "@/hooks/useTheme";

// Clerk renders its own UI, so the theme is passed through its appearance variables.
export function ThemedSignIn() {
  const { dark } = useTheme();
  return (
    <SignIn
      appearance={
        dark
          ? {
              variables: {
                colorBackground: "#1a2233",
                colorForeground: "#f9fafb",
                colorMutedForeground: "#d1d5db",
                colorMuted: "#111827",
                colorInput: "#111827",
                colorInputForeground: "#f9fafb",
                colorNeutral: "#f9fafb",
                colorPrimary: "#2563eb",
                colorPrimaryForeground: "#ffffff",
                colorBorder: "#374151",
              },
            }
          : undefined
      }
    />
  );
}
