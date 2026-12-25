import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { ThemedToaster } from "@/components/layout/ThemedToaster";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DS Valerio",
  description: "Sistema de gestión para hojalatería",
  icons: {
    icon: "/dsvalerio-logo-01.svg",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <ClerkProvider>
      <html lang={locale} suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        </head>
        <body className={inter.className}>
          <NextIntlClientProvider messages={messages}>
            {children}
            <ThemedToaster />
          </NextIntlClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
