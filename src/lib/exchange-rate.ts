// Ministerio de Hacienda republishes the official BCCR dollar rate as open JSON (no token needed).
const RATE_URL = "https://api.hacienda.go.cr/indicadores/tc/dolar";

export function crcToUsd(amountCrc: number, rate: number): number {
  if (!(rate > 0)) return amountCrc;
  return Math.round((amountCrc / rate) * 100) / 100;
}

export function parseSellRate(payload: unknown): number | null {
  const value = (payload as { venta?: { valor?: unknown } } | null)?.venta?.valor;
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export async function fetchSellRate(): Promise<number | null> {
  const res = await fetch(RATE_URL, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  return parseSellRate(await res.json());
}
