import { TimeEntry } from '../types/database';
import { formatTimeEastern } from './timezone';
import { calcDurationHours } from './duration';

/**
 * Generate CSV string from time entries.
 * Columns: date, start_local, end_local, break_minutes, duration_hours, notes, created_by_role, approved
 */
export function entriesToCsv(entries: TimeEntry[]): string {
  const header = 'date,start_local,end_local,break_minutes,duration_hours,notes,created_by_role,approved';

  const rows = entries
    .filter(e => !e.is_active)
    .sort((a, b) => a.work_date.localeCompare(b.work_date) || a.start_utc.localeCompare(b.start_utc))
    .map(entry => {
      const startLocal = formatTimeEastern(entry.start_utc, 'yyyy-MM-dd HH:mm:ss');
      const endLocal = formatTimeEastern(entry.end_utc, 'yyyy-MM-dd HH:mm:ss');
      const duration = calcDurationHours(entry.start_utc, entry.end_utc, entry.break_minutes);
      const notes = escapeCSV(entry.notes || '');
      return [
        entry.work_date,
        startLocal,
        endLocal,
        entry.break_minutes,
        duration.toFixed(2),
        notes,
        entry.created_by_role,
        entry.approved ? 'yes' : 'no',
      ].join(',');
    });

  return [header, ...rows].join('\n');
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
