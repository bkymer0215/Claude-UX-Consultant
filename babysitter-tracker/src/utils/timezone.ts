import { format, parseISO } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';

export const TIMEZONE = 'America/New_York';
export const YEAR = 2026;
export const YEAR_START = '2026-01-01';
export const YEAR_END = '2026-12-31';

/**
 * Convert a UTC ISO string to a Date in America/New_York timezone.
 */
export function utcToEastern(utcIso: string): Date {
  return toZonedTime(parseISO(utcIso), TIMEZONE);
}

/**
 * Convert a local Eastern time Date to UTC ISO string.
 */
export function easternToUtc(localDate: Date): string {
  const utcDate = fromZonedTime(localDate, TIMEZONE);
  return utcDate.toISOString();
}

/**
 * Get current time in Eastern timezone.
 */
export function nowEastern(): Date {
  return toZonedTime(new Date(), TIMEZONE);
}

/**
 * Format a UTC ISO string for display in Eastern time.
 */
export function formatTimeEastern(utcIso: string, fmt: string = 'h:mm a'): string {
  const eastern = utcToEastern(utcIso);
  return format(eastern, fmt);
}

/**
 * Format a UTC ISO string to get the Eastern work_date (YYYY-MM-DD).
 */
export function getWorkDateFromUtc(utcIso: string): string {
  const eastern = utcToEastern(utcIso);
  return format(eastern, 'yyyy-MM-dd');
}

/**
 * Get today's date string in Eastern time.
 */
export function todayEastern(): string {
  return format(nowEastern(), 'yyyy-MM-dd');
}

/**
 * Check if a date string is within 2026.
 */
export function isDateIn2026(dateStr: string): boolean {
  return dateStr >= YEAR_START && dateStr <= YEAR_END;
}

/**
 * Format a date string for display.
 */
export function formatDateDisplay(dateStr: string): string {
  const date = parseISO(dateStr);
  return format(date, 'EEEE, MMMM d, yyyy');
}
