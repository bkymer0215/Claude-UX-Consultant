import { differenceInSeconds, differenceInMinutes } from 'date-fns';
import { parseISO } from 'date-fns';

/**
 * Calculate duration in hours between two UTC ISO timestamps, minus break minutes.
 */
export function calcDurationHours(
  startUtc: string,
  endUtc: string,
  breakMinutes: number = 0
): number {
  const start = parseISO(startUtc);
  const end = parseISO(endUtc);
  const totalSeconds = differenceInSeconds(end, start);
  const breakSeconds = breakMinutes * 60;
  const netSeconds = Math.max(0, totalSeconds - breakSeconds);
  return Number((netSeconds / 3600).toFixed(2));
}

/**
 * Format hours as "Xh Ym" string.
 */
export function formatHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Format seconds into HH:MM:SS for live timer display.
 */
export function formatTimer(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [
    h.toString().padStart(2, '0'),
    m.toString().padStart(2, '0'),
    s.toString().padStart(2, '0'),
  ].join(':');
}

/**
 * Calculate total hours for a list of entries.
 */
export function totalHours(
  entries: Array<{ start_utc: string; end_utc: string; break_minutes: number; is_active: boolean }>
): number {
  return entries
    .filter(e => !e.is_active) // exclude active (in-progress) entries
    .reduce((sum, e) => sum + calcDurationHours(e.start_utc, e.end_utc, e.break_minutes), 0);
}
