import { format, parseISO, startOfDay, addDays } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';
import { TIMEZONE } from './timezone';
import { TimeEntryInsert } from '../types/database';

interface SplitInput {
  household_id: string;
  sitter_user_id: string;
  start_utc: string; // ISO
  end_utc: string;   // ISO
  break_minutes: number;
  notes: string | null;
  created_by: string;
  created_by_role: 'admin' | 'sitter';
}

/**
 * If a shift crosses midnight in America/New_York, split it into
 * two entries at 11:59:59 PM / 12:00:00 AM.
 *
 * Returns an array of 1 or 2 TimeEntryInsert objects.
 */
export function splitAtMidnight(input: SplitInput): TimeEntryInsert[] {
  const startEastern = toZonedTime(parseISO(input.start_utc), TIMEZONE);
  const endEastern = toZonedTime(parseISO(input.end_utc), TIMEZONE);

  const startDateStr = format(startEastern, 'yyyy-MM-dd');
  const endDateStr = format(endEastern, 'yyyy-MM-dd');

  // Same calendar day in Eastern time - no split needed
  if (startDateStr === endDateStr) {
    return [{
      household_id: input.household_id,
      sitter_user_id: input.sitter_user_id,
      work_date: startDateStr,
      start_utc: input.start_utc,
      end_utc: input.end_utc,
      break_minutes: input.break_minutes,
      notes: input.notes || undefined,
      created_by: input.created_by,
      created_by_role: input.created_by_role,
    }];
  }

  // Crosses midnight - split at midnight Eastern
  // Midnight of the end date in Eastern time
  const midnightEastern = startOfDay(endEastern);
  const midnightUtc = fromZonedTime(midnightEastern, TIMEZONE);

  // One second before midnight for the end of entry 1
  const justBeforeMidnight = new Date(midnightUtc.getTime() - 1000);

  // Entry 1: start -> 11:59:59 PM on start date
  const entry1: TimeEntryInsert = {
    household_id: input.household_id,
    sitter_user_id: input.sitter_user_id,
    work_date: startDateStr,
    start_utc: input.start_utc,
    end_utc: justBeforeMidnight.toISOString(),
    break_minutes: input.break_minutes, // assign all break to first entry
    notes: input.notes ? `${input.notes} (before midnight)` : 'Before midnight',
    created_by: input.created_by,
    created_by_role: input.created_by_role,
  };

  // Entry 2: midnight -> end
  const entry2: TimeEntryInsert = {
    household_id: input.household_id,
    sitter_user_id: input.sitter_user_id,
    work_date: endDateStr,
    start_utc: midnightUtc.toISOString(),
    end_utc: input.end_utc,
    break_minutes: 0,
    notes: input.notes ? `${input.notes} (after midnight)` : 'After midnight',
    created_by: input.created_by,
    created_by_role: input.created_by_role,
  };

  return [entry1, entry2];
}
