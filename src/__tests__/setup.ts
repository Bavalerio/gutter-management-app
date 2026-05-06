import "@testing-library/jest-dom";
import { vi } from "vitest";

// Mock Next.js navigation hooks
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  redirect: vi.fn(),
}));

// Mock Clerk
vi.mock("@clerk/nextjs", () => ({
  useClerk: () => ({ signOut: vi.fn() }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn().mockResolvedValue({ userId: "user_test123" }),
  currentUser: vi.fn().mockResolvedValue({
    emailAddresses: [{ emailAddress: "test@example.com" }],
  }),
}));

// Mock next-intl
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "es",
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn().mockResolvedValue("es"),
  getMessages: vi.fn().mockResolvedValue({}),
}));
