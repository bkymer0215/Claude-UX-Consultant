import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import { Settings } from '../types/database';
import { useAuth } from '../contexts/AuthContext';

export function useSettings() {
  const { household } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(false);

  const householdId = household?.household_id;

  const fetchSettings = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('settings')
      .select('*')
      .eq('household_id', householdId)
      .single();

    if (data) {
      setSettings(data as Settings);
    }
    setLoading(false);
  }, [householdId]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSettings = async (updates: Partial<Settings>) => {
    if (!householdId) return { error: 'No household' };

    const { error } = await supabase
      .from('settings')
      .update(updates)
      .eq('household_id', householdId);

    if (error) {
      return { error: error.message };
    }
    await fetchSettings();
    return { error: null };
  };

  return {
    settings,
    loading,
    updateSettings,
    refetch: fetchSettings,
  };
}
