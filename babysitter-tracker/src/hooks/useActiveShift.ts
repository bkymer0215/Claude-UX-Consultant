import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import { TimeEntry } from '../types/database';
import { useAuth } from '../contexts/AuthContext';
import { todayEastern, isDateIn2026, easternToUtc, nowEastern, getWorkDateFromUtc } from '../utils/timezone';
import { splitAtMidnight } from '../utils/midnightSplit';

export function useActiveShift() {
  const { household, user, role } = useAuth();
  const [activeShift, setActiveShift] = useState<TimeEntry | null>(null);
  const [loading, setLoading] = useState(false);

  const householdId = household?.household_id;

  const fetchActiveShift = useCallback(async () => {
    if (!householdId || !user) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('time_entries')
      .select('*')
      .eq('household_id', householdId)
      .eq('sitter_user_id', user.id)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (data) {
      setActiveShift(data as TimeEntry);
    } else {
      setActiveShift(null);
    }
    setLoading(false);
  }, [householdId, user]);

  useEffect(() => {
    fetchActiveShift();
  }, [fetchActiveShift]);

  const clockIn = async () => {
    if (!householdId || !user || !role) {
      return { error: 'Not authenticated' };
    }

    // Prevent double clock-in
    if (activeShift) {
      return { error: 'Already clocked in' };
    }

    const today = todayEastern();
    if (!isDateIn2026(today)) {
      return { error: 'Cannot clock in outside of 2026' };
    }

    const now = new Date().toISOString();
    // For active shifts, set end_utc to a far future placeholder
    // (will be updated on clock-out)
    const farFuture = '2026-12-31T23:59:59.000Z';

    const { data, error } = await supabase
      .from('time_entries')
      .insert({
        household_id: householdId,
        sitter_user_id: user.id,
        work_date: today,
        start_utc: now,
        end_utc: farFuture,
        break_minutes: 0,
        created_by: user.id,
        created_by_role: role,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return { error: error.message };
    }

    setActiveShift(data as TimeEntry);
    return { error: null };
  };

  const clockOut = async () => {
    if (!activeShift || !user || !role || !householdId) {
      return { error: 'No active shift to clock out' };
    }

    const endUtc = new Date().toISOString();
    const startUtc = activeShift.start_utc;
    const workDate = getWorkDateFromUtc(startUtc);

    // Delete the active placeholder entry
    await supabase
      .from('time_entries')
      .delete()
      .eq('id', activeShift.id);

    // Create final entry(ies) with midnight split if needed
    const entriesToInsert = splitAtMidnight({
      household_id: householdId,
      sitter_user_id: user.id,
      start_utc: startUtc,
      end_utc: endUtc,
      break_minutes: 0,
      notes: null,
      created_by: user.id,
      created_by_role: role,
    });

    // Validate dates
    for (const entry of entriesToInsert) {
      if (!isDateIn2026(entry.work_date)) {
        return { error: 'Entry date must be within 2026' };
      }
    }

    const { error } = await supabase
      .from('time_entries')
      .insert(entriesToInsert);

    if (error) {
      return { error: error.message };
    }

    setActiveShift(null);
    return { error: null };
  };

  return {
    activeShift,
    loading,
    clockIn,
    clockOut,
    refetch: fetchActiveShift,
  };
}
