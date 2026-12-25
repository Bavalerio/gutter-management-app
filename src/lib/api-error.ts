import { NextResponse } from "next/server";
import { errorInfo, formatErrorMessage, type ErrorCode, type ErrorParams } from "./errors";

export interface ApiErrorBody {
  error: string;
  code?: ErrorCode;
  params?: ErrorParams;
}

/** JSON error response for a known code. */
export function apiError(code: ErrorCode, status: number, params?: ErrorParams): NextResponse<ApiErrorBody> {
  return NextResponse.json({ error: formatErrorMessage(code, params), code, params }, { status });
}

/** JSON error response for a caught exception. Unknown failures are logged and answered generically. */
export function errorResponse(e: unknown, status = 400): NextResponse<ApiErrorBody> {
  const info = errorInfo(e);
  if (info.code === "INTERNAL_ERROR") {
    console.error("[api] Unexpected error:", e);
    return NextResponse.json({ error: info.message, code: info.code }, { status: 500 });
  }
  return NextResponse.json({ error: info.message, code: info.code, params: info.params }, { status });
}
