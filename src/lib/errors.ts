/**
 * Machine-readable API errors. The server answers `{ error, code, params }`: `error` is a
 * Spanish default (logs, curl, old clients) and `code` + `params` let the UI show the message
 * in the user's language through the `errors` namespace of messages/*.json.
 */

/** Spanish default message per code. `{name}` placeholders are filled from params. */
export const ERROR_MESSAGES = {
  UNAUTHORIZED: "No autorizado",
  ADMIN_REQUIRED: "Se requieren permisos de administrador",
  NOT_FOUND: "No encontrado",
  INVALID_DATA: "Datos inválidos",
  INCOMPLETE_DATA: "Datos incompletos",
  INVALID_JSON: "JSON inválido",
  NAME_REQUIRED: "El nombre es requerido",
  NAME_EMPTY: "El nombre no puede estar vacío",
  INVALID_COUNTRY: "País inválido",
  INVALID_STATE: "Estado inválido",
  INVALID_AMOUNT: "Monto o cantidad inválidos",
  INVALID_EMAIL: "Correo electrónico inválido",
  INVALID_EDIT_TYPE: "Tipo de edición no válido",
  INVALID_LOCALE: "Idioma inválido",
  WEEK_REQUIRED: "Parámetro 'week' requerido",
  INVALID_ATTENDANCE_VALUE: "valor debe ser 0, 0.5 o 1",
  VOID_REASON_REQUIRED: "El motivo es obligatorio para anular una factura.",
  PRICE_REASON_REQUIRED: "El motivo es obligatorio al cambiar un precio.",
  INVOICE_NOT_FOUND: "Factura no encontrada",
  ITEM_NOT_FOUND: "Item no encontrado",
  CONTRACT_NOT_FOUND: "Contrato no encontrado",
  CLIENT_NOT_FOUND: "Cliente no encontrado",
  EMPLOYEE_NOT_FOUND: "Empleado no encontrado",
  ADVANCE_NOT_FOUND: "Adelanto no encontrado",
  PROFORMA_NOT_FOUND: "Proforma no encontrada",
  SALE_NEEDS_ITEM: "La venta debe tener al menos un artículo.",
  INVOICE_VOIDED_STATE: "No se puede cambiar el estado de una factura anulada",
  INVOICE_VOIDED_EDIT: "No se puede modificar una factura anulada",
  ALREADY_VOIDED: "Factura no encontrada o ya fue anulada",
  ALREADY_INVOICE: "El documento ya es una factura",
  PROFORMA_VOIDED: "No se puede convertir una proforma anulada",
  STOCK_INSUFFICIENT: "Stock insuficiente: {nombre}",
  MATERIAL_REQUIRED: "Seleccione un artículo del inventario para este tipo de línea",
  MATERIAL_TYPE_MISMATCH: "El artículo no corresponde al tipo de línea",
  CONTRACT_NOT_DRAFT: "Solo se pueden editar contratos en borrador",
  CURRENCY_MISMATCH: "El {campo} del adelanto ({recibido}) debe coincidir con el del empleado ({esperado})",
  MAIL_NOT_CONFIGURED: "Falta configurar variables de entorno de correo: {vars}",
  EMAIL_SEND_FAILED: "No se pudo enviar el correo",
  INTERNAL_ERROR: "Ocurrió un error inesperado. Intente de nuevo.",
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;
export type ErrorParams = Record<string, string | number>;

export function formatErrorMessage(code: ErrorCode, params?: ErrorParams): string {
  return ERROR_MESSAGES[code].replace(/\{(\w+)\}/g, (_, key: string) => String(params?.[key] ?? `{${key}}`));
}

export class AppError extends Error {
  constructor(readonly code: ErrorCode, readonly params?: ErrorParams) {
    super(formatErrorMessage(code, params));
    this.name = "AppError";
  }
}

export interface ErrorInfo {
  code?: ErrorCode;
  params?: ErrorParams;
  message: string;
}

// Messages raised by SQL functions (RAISE EXCEPTION) mapped to codes.
const DB_MESSAGE_PATTERNS: { pattern: RegExp; code: ErrorCode; params?: (m: RegExpMatchArray) => ErrorParams }[] = [
  { pattern: /^Stock insuficiente: (.+)$/, code: "STOCK_INSUFFICIENT", params: m => ({ nombre: m[1] }) },
  // Older database versions named the type and id instead of the material.
  { pattern: /^Stock insuficiente para (\S+) ID: (\S+)$/, code: "STOCK_INSUFFICIENT", params: m => ({ nombre: `${m[1]} (${m[2]})` }) },
  { pattern: /^Factura no encontrada o ya fue anulada$/, code: "ALREADY_VOIDED" },
  { pattern: /^Proforma no encontrada$/, code: "PROFORMA_NOT_FOUND" },
  { pattern: /^El documento ya es una factura$/, code: "ALREADY_INVOICE" },
  { pattern: /^No se puede convertir una proforma anulada$/, code: "PROFORMA_VOIDED" },
];

const RAISE_EXCEPTION = "P0001";

/**
 * Normalizes anything thrown by the app into an `ErrorInfo`.
 * Drizzle wraps Postgres errors as "Failed query: ...", so the real message lives in `cause`;
 * anything we cannot classify is reported generically instead of leaking SQL to the client.
 */
export function errorInfo(e: unknown): ErrorInfo {
  if (e instanceof AppError) return { code: e.code, params: e.params, message: e.message };

  const cause = (e as { cause?: { code?: string; message?: string } } | null)?.cause;
  if (cause?.code === RAISE_EXCEPTION && cause.message) {
    for (const { pattern, code, params } of DB_MESSAGE_PATTERNS) {
      const match = cause.message.match(pattern);
      if (match) {
        const p = params?.(match);
        return { code, params: p, message: formatErrorMessage(code, p) };
      }
    }
    return { message: cause.message };
  }

  if (e instanceof Error && !e.message.startsWith("Failed query")) return { message: e.message };
  return { code: "INTERNAL_ERROR", message: ERROR_MESSAGES.INTERNAL_ERROR };
}
