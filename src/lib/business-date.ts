/**
 * Business dates. A document's calendar date is the local date of its country, never the server's:
 * Costa Rica is UTC-6 and Panama UTC-5 (neither observes DST), while Vercel and Postgres run on UTC,
 * so after 6 p.m. in Costa Rica "today" in UTC is already tomorrow.
 *
 * The SQL counterpart is public.business_today(pais) / public.business_year(pais)
 * (migration 20261227100000_business_dates.sql); keep both timezone maps in sync.
 *
 * Dates travel as plain "YYYY-MM-DD" strings. Arithmetic on them goes through UTC noon so no
 * timezone of the machine running the code can shift the day.
 */

export type BusinessCountry = "CR" | "PA";

export const BUSINESS_TIMEZONES: Record<BusinessCountry, string> = {
  CR: "America/Costa_Rica",
  PA: "America/Panama",
};

/** Company home country: used where a record has no country of its own (weekly report, payroll week). */
export const DEFAULT_COUNTRY: BusinessCountry = "CR";

const timezoneOf = (pais: string): string =>
  BUSINESS_TIMEZONES[pais as BusinessCountry] ?? BUSINESS_TIMEZONES[DEFAULT_COUNTRY];

/** Today's calendar date ("YYYY-MM-DD") in the country's timezone. */
export function todayIn(pais: string = DEFAULT_COUNTRY, now: Date = new Date()): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezoneOf(pais), year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

/** Calendar year in the country's timezone (used in document numbers: F-2026-001). */
export function yearIn(pais: string = DEFAULT_COUNTRY, now: Date = new Date()): number {
  return Number(todayIn(pais, now).slice(0, 4));
}

const noonUtc = (ymd: string): Date => new Date(`${ymd}T12:00:00Z`);

export function addDays(ymd: string, days: number): string {
  const d = noonUtc(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday (as "YYYY-MM-DD") of the Monday-to-Sunday week that contains the date. */
export function mondayOf(ymd: string): string {
  const dow = noonUtc(ymd).getUTCDay(); // 0 = Sunday
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

/** Format a "YYYY-MM-DD" date without letting the machine's timezone move it. */
export function formatYmd(ymd: string, locale: string, options: Intl.DateTimeFormatOptions): string {
  return noonUtc(ymd).toLocaleDateString(locale, { ...options, timeZone: "UTC" });
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" from a Date's *local* calendar fields (`toISOString()` would use UTC and can shift the day). */
export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local-midnight Date for a "YYYY-MM-DD" string (the inverse of `toYmd`). */
export function dateFromYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export interface WeekRange {
  /** Monday, YYYY-MM-DD. */
  start: string;
  /** Saturday, YYYY-MM-DD. */
  end: string;
  /** "28 abr al 2 may 2026". */
  label: string;
}

/**
 * The week the weekly report covers: Monday to Saturday of the week before the one `now` falls in,
 * counted on the company's calendar. `override` is the Monday of an explicit week.
 */
export function previousWeekRange(now: Date = new Date(), override?: string): WeekRange {
  const monday = override ?? addDays(mondayOf(todayIn(DEFAULT_COUNTRY, now)), -7);
  const saturday = addDays(monday, 5);
  const fmt = (ymd: string) => formatYmd(ymd, "es-CR", { day: "numeric", month: "short" });
  return { start: monday, end: saturday, label: `${fmt(monday)} al ${fmt(saturday)} ${saturday.slice(0, 4)}` };
}
