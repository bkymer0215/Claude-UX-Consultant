import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import { TimeEntry, TimeEntryInsert } from '../types/database';
import { useAuth } from '../contexts/AuthContext';
import { splitAtMidnight } from '../utils/midnightSplit';
import { getWorkDateFromUtc, isDateIn2026 } from '../utils/timezone';

export function useTimeEntries(dateFilter?: string) {
  const { household, user, role } = useAuth();
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const householdId = household?.household_id;

  const fetchEntries = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);

    let query = supabase
      .from('time_entries')
      .select('*')
      .eq('household_id', householdId)
      .order('start_utc', { ascending: true });

    if (dateFilter) {
      query = query.eq('work_date', dateFilter);
    }

    const { data, error: fetchError } = await query;

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setEntries((data as TimeEntry[]) || []);
    }
    setLoading(false);
  }, [householdId, dateFilter]);

  // Subscribe to realtime changes
  useEffect(() => {
    if (!householdId) return;

    fetchEntries();

    const channel = supabase
      .channel(`time_entries:${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'time_entries',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          // Refetch on any change
          fetchEntries();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [householdId, fetchEntries]);

  const addEntry = async (input: Omit<TimeEntryInsert, 'household_id' | 'created_by' | 'created_by_role' | 'sitter_user_id'> & { sitter_user_id?: string }) => {
    if (!householdId || !user || !role) {
      return { error: 'Not authenticated or no household' };
    }

    const workDate = input.work_date || getWorkDateFromUtc(input.start_utc);
    if (!isDateIn2026(workDate)) {
      return { error: 'Date must be within 2026' };
    }

    const sitterId = input.sitter_user_id || user.id;
    const fullInput = {
      ...input,
      household_id: householdId,
      sitter_user_id: sitterId,
      created_by: user.id,
      created_by_role: role,
      work_date: workDate,
    };

    // Check for midnight split
    const entriesToInsert = splitAtMidnight(fullInput);

    // Validate all work dates are in 2026
    for (const entry of entriesToInsert) {
      if (!isDateIn2026(entry.work_date)) {
        return { error: 'Entry date must be within 2026' };
      }
    }

    const { error: insertError } = await supabase
      .from('time_entries')
      .insert(entriesToInsert);

    if (insertError) {
      return { error: insertError.message };
    }
    return { error: null };
  };

  const updateEntry = async (id: string, updates: Partial<TimeEntry>) => {
    const { error: updateError } = await supabase
      .from('time_entries')
      .update(updates)
      .eq('id', id);

    if (updateError) {
      return { error: updateError.message };
    }
    return { error: null };
  };

  const deleteEntry = async (id: string) => {
    const { error: deleteError } = await supabase
      .from('time_entries')
      .delete()
      .eq('id', id);

    if (deleteError) {
      return { error: deleteError.message };
    }
    return { error: null };
  };

  const approveEntry = async (id: string, approved: boolean) => {
    if (!user) return { error: 'Not authenticated' };

    const updates: Partial<TimeEntry> = {
      approved,
      approved_by: approved ? user.id : null,
      approved_at: approved ? new Date().toISOString() : null,
    };

    return updateEntry(id, updates);
  };

  return {
    entries,
    loading,
    error,
    addEntry,
    updateEntry,
    deleteEntry,
    approveEntry,
    refetch: fetchEntries,
  };
}
