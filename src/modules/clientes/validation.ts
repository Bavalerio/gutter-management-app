import { AppError } from "@/lib/errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** An email, when present, must look like one (empty/null means "none"). */
export function normalizeEmail(email: unknown): string | null | undefined {
  if (email === undefined) return undefined;
  if (email === null || email === "") return null;
  if (typeof email !== "string" || email.length > 254 || !EMAIL.test(email.trim())) throw new AppError("INVALID_EMAIL");
  return email.trim();
}
