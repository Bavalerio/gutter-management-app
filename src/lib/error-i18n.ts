import type { ErrorCode, ErrorParams } from "./errors";

type Translator = ((key: string, values?: ErrorParams) => string) & { has?: (key: string) => boolean };

interface ErrorPayload {
  error?: string;
  code?: ErrorCode;
  params?: ErrorParams;
}

/**
 * Message to show for a failed API call, in the user's language.
 * `te` is `useTranslations("errors")`. Falls back to the server's text, then to `fallback`.
 */
export function translateApiError(te: Translator, body: ErrorPayload | null | undefined, fallback: string): string {
  if (body?.code && (te.has ? te.has(body.code) : true)) return te(body.code, body.params);
  return body?.error ?? fallback;
}
