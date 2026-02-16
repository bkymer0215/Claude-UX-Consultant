import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  format,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addWeeks,
  subWeeks,
  addMonths,
  subMonths,
  parseISO,
} from 'date-fns';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase } from '../utils/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { TimeEntry } from '../types/database';
import { calcDurationHours, formatHours, totalHours } from '../utils/duration';
import { entriesToCsv } from '../utils/csv';
import { YEAR, isDateIn2026 } from '../utils/timezone';

type ViewMode = 'week' | 'month';

export function SummaryScreen() {
  const { household } = useAuth();
  const { settings } = useSettings();
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [currentDate, setCurrentDate] = useState(new Date(2026, 0, 5)); // first week of 2026
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const rangeStart = viewMode === 'week'
    ? format(startOfWeek(currentDate), 'yyyy-MM-dd')
    : format(startOfMonth(currentDate), 'yyyy-MM-dd');

  const rangeEnd = viewMode === 'week'
    ? format(endOfWeek(currentDate), 'yyyy-MM-dd')
    : format(endOfMonth(currentDate), 'yyyy-MM-dd');

  // Clamp to 2026
  const clampedStart = rangeStart < '2026-01-01' ? '2026-01-01' : rangeStart;
  const clampedEnd = rangeEnd > '2026-12-31' ? '2026-12-31' : rangeEnd;

  const fetchEntries = useCallback(async () => {
    if (!household?.household_id) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('time_entries')
      .select('*')
      .eq('household_id', household.household_id)
      .gte('work_date', clampedStart)
      .lte('work_date', clampedEnd)
      .eq('is_active', false)
      .order('work_date', { ascending: true })
      .order('start_utc', { ascending: true });

    if (data) {
      setEntries(data as TimeEntry[]);
    }
    setLoading(false);
  }, [household?.household_id, clampedStart, clampedEnd]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const goPrev = () => {
    if (viewMode === 'week') {
      const prev = subWeeks(currentDate, 1);
      if (prev.getFullYear() >= YEAR) setCurrentDate(prev);
    } else {
      const prev = subMonths(currentDate, 1);
      if (prev.getFullYear() >= YEAR) setCurrentDate(prev);
    }
  };

  const goNext = () => {
    if (viewMode === 'week') {
      const next = addWeeks(currentDate, 1);
      if (next.getFullYear() <= YEAR) setCurrentDate(next);
    } else {
      const next = addMonths(currentDate, 1);
      if (next.getFullYear() <= YEAR) setCurrentDate(next);
    }
  };

  const canGoPrev = viewMode === 'week'
    ? subWeeks(currentDate, 1).getFullYear() >= YEAR
    : subMonths(currentDate, 1).getFullYear() >= YEAR;

  const canGoNext = viewMode === 'week'
    ? addWeeks(currentDate, 1).getFullYear() <= YEAR
    : addMonths(currentDate, 1).getFullYear() <= YEAR;

  const total = totalHours(entries);
  const rate = settings?.hourly_rate || 0;
  const estimatedPay = total * rate;

  // Group entries by date for display
  const grouped: Record<string, TimeEntry[]> = {};
  for (const entry of entries) {
    if (!grouped[entry.work_date]) grouped[entry.work_date] = [];
    grouped[entry.work_date].push(entry);
  }

  const handleExport = async () => {
    if (entries.length === 0) {
      Alert.alert('No Data', 'No entries to export for this period.');
      return;
    }

    const csv = entriesToCsv(entries);
    const filename = `babysitter_${clampedStart}_to_${clampedEnd}.csv`;
    const fileUri = FileSystem.documentDirectory + filename;

    await FileSystem.writeAsStringAsync(fileUri, csv);

    if (Platform.OS === 'web') {
      Alert.alert('Export', 'CSV export is not supported on web. Use mobile.');
      return;
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
      });
    } else {
      // Fallback: use Share API
      await Share.share({
        message: csv,
        title: filename,
      });
    }
  };

  const rangeLabel = viewMode === 'week'
    ? `${format(parseISO(clampedStart), 'MMM d')} – ${format(parseISO(clampedEnd), 'MMM d, yyyy')}`
    : format(currentDate, 'MMMM yyyy');

  return (
    <ScrollView style={styles.container}>
      {/* View mode toggle */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'week' && styles.toggleActive]}
          onPress={() => setViewMode('week')}
        >
          <Text style={[styles.toggleText, viewMode === 'week' && styles.toggleTextActive]}>
            Week
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'month' && styles.toggleActive]}
          onPress={() => setViewMode('month')}
        >
          <Text style={[styles.toggleText, viewMode === 'month' && styles.toggleTextActive]}>
            Month
          </Text>
        </TouchableOpacity>
      </View>

      {/* Navigation */}
      <View style={styles.navRow}>
        <TouchableOpacity onPress={goPrev} disabled={!canGoPrev}>
          <Ionicons name="chevron-back" size={24} color={canGoPrev ? '#212121' : '#E0E0E0'} />
        </TouchableOpacity>
        <Text style={styles.rangeLabel}>{rangeLabel}</Text>
        <TouchableOpacity onPress={goNext} disabled={!canGoNext}>
          <Ionicons name="chevron-forward" size={24} color={canGoNext ? '#212121' : '#E0E0E0'} />
        </TouchableOpacity>
      </View>

      {/* Summary cards */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total Hours</Text>
          <Text style={styles.summaryValue}>{formatHours(total)}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Est. Pay</Text>
          <Text style={[styles.summaryValue, styles.payValue]}>
            ${estimatedPay.toFixed(2)}
          </Text>
        </View>
      </View>

      {rate > 0 && (
        <Text style={styles.rateInfo}>Rate: ${rate.toFixed(2)}/hr</Text>
      )}

      {/* Export button */}
      <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
        <Ionicons name="download-outline" size={20} color="#fff" />
        <Text style={styles.exportText}>Export CSV</Text>
      </TouchableOpacity>

      {/* Daily breakdown */}
      <Text style={styles.sectionTitle}>Daily Breakdown</Text>
      {Object.keys(grouped).length === 0 && (
        <Text style={styles.emptyText}>No entries for this period.</Text>
      )}
      {Object.entries(grouped).map(([date, dayEntries]) => {
        const dayTotal = totalHours(dayEntries);
        return (
          <View key={date} style={styles.dayRow}>
            <View>
              <Text style={styles.dayDate}>{format(parseISO(date), 'EEE, MMM d')}</Text>
              <Text style={styles.dayEntryCount}>
                {dayEntries.length} {dayEntries.length === 1 ? 'entry' : 'entries'}
              </Text>
            </View>
            <View style={styles.dayRight}>
              <Text style={styles.dayHours}>{formatHours(dayTotal)}</Text>
              {rate > 0 && (
                <Text style={styles.dayPay}>${(dayTotal * rate).toFixed(2)}</Text>
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    padding: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#E0E0E0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  toggleActive: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#757575',
  },
  toggleTextActive: {
    color: '#212121',
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  rangeLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#757575',
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#212121',
    marginTop: 4,
  },
  payValue: {
    color: '#4CAF50',
  },
  rateInfo: {
    textAlign: 'center',
    fontSize: 13,
    color: '#9E9E9E',
    marginBottom: 16,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A90D9',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    gap: 8,
  },
  exportText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 12,
  },
  emptyText: {
    textAlign: 'center',
    color: '#9E9E9E',
    fontSize: 14,
    paddingVertical: 24,
  },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  dayDate: {
    fontSize: 15,
    fontWeight: '600',
    color: '#212121',
  },
  dayEntryCount: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 2,
  },
  dayRight: {
    alignItems: 'flex-end',
  },
  dayHours: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
  },
  dayPay: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '600',
    marginTop: 2,
  },
});
