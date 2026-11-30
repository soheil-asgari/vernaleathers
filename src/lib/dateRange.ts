import { toFa } from "./toFa";

/**
 * Jalali date-range parsing for admin filters and reports.
 * Accepts ISO dates "YYYY-MM-DD" (from <input type="date">) as day boundaries
 * in Asia/Tehran local time and converts them to UTC Date objects.
 */

const TEHRAN_OFFSET_MIN = 210; // +03:30 (Iran no longer observes DST)

function tehranToUtc(y: number, m: number, d: number, endOfDay = false): Date {
  const utcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - TEHRAN_OFFSET_MIN * 60_000;
  return endOfDay ? new Date(utcMs + 24 * 60 * 60_000 - 1) : new Date(utcMs);
}

export interface DateRange {
  from: Date;
  to: Date;
}

export interface RangeValidation {
  range?: DateRange;
  error?: string;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseOne(value: string | undefined, endOfDay: boolean): Date | null {
  if (!value) return null;
  const m = ISO_DATE.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d] = m;
  const date = tehranToUtc(Number(y), Number(mo), Number(d), endOfDay);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Parse from/to search params into a DateRange (to is inclusive end-of-day). */
export function parseDateRange(fromStr?: string, toStr?: string): RangeValidation {
  const from = parseOne(fromStr, false);
  const to = parseOne(toStr, true);
  if (fromStr && !from) return { error: "تاریخ شروع نامعتبر است." };
  if (toStr && !to) return { error: "تاریخ پایان نامعتبر است." };
  if (from && to && from > to) return { error: "تاریخ شروع باید قبل از تاریخ پایان باشد." };
  return { range: from || to ? { from: from ?? new Date(0), to: to ?? new Date() } : undefined };
}

/** Format a Date as an ISO yyyy-mm-dd string in Tehran local time (for date inputs). */
export function toTehranIsoDate(date: Date): string {
  const shifted = new Date(date.getTime() + TEHRAN_OFFSET_MIN * 60_000);
  return shifted.toISOString().slice(0, 10);
}

/** Human label for a date range, Persian digits. */
export function formatDateRangeLabel(range: DateRange): string {
  return `${toFa(toTehranIsoDate(range.from))} تا ${toFa(toTehranIsoDate(range.to))}`;
}
