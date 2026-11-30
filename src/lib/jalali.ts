import { toFa } from "./toFa";
import { format, differenceInCalendarDays } from "date-fns-jalali";

/** Format a date as Jalali, e.g. "۱۴ آبان ۱۴۰۳". */
export function formatJalali(date: Date | string | number): string {
  const d = new Date(date);
  return toFa(format(d, "d MMMM yyyy"));
}

/** Format a date with time, e.g. "۱۴ آبان ۱۴۰۳، ساعت ۰۹:۳۰". */
export function formatJalaliDateTime(date: Date | string | number): string {
  const d = new Date(date);
  return `${toFa(format(d, "d MMMM yyyy"))}، ساعت ${toFa(format(d, "HH:mm"))}`;
}

/** Relative label in Persian for dates within the last 30 days. */
export function jalaliRelative(date: Date | string | number): string {
  const d = new Date(date);
  const days = differenceInCalendarDays(new Date(), d);
  if (days === 0) return "امروز";
  if (days === 1) return "دیروز";
  if (days < 30) return `${toFa(days)} روز پیش`;
  return formatJalali(d);
}
