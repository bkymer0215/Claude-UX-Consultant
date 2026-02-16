import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  parseISO,
} from 'date-fns';
import { supabase } from '../utils/supabase';
import { useAuth } from '../contexts/AuthContext';
import { TimeEntry } from '../types/database';
import { calcDurationHours } from '../utils/duration';
import { YEAR, todayEastern } from '../utils/timezone';

interface CalendarScreenProps {
  onSelectDate: (date: string) => void;
}

interface DaySummary {
  totalHours: number;
  hasApproved: boolean;
  entryCount: number;
}

export function CalendarScreen({ onSelectDate }: CalendarScreenProps) {
  const { household } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date(2026, 0, 1));
  const [daySummaries, setDaySummaries] = useState<Record<string, DaySummary>>({});
  const today = todayEastern();

  const fetchMonthEntries = useCallback(async () => {
    if (!household?.household_id) return;

    const monthStart = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
    const monthEnd = format(endOfMonth(currentMonth), 'yyyy-MM-dd');

    const { data, error } = await supabase
      .from('time_entries')
      .select('*')
      .eq('household_id', household.household_id)
      .gte('work_date', monthStart)
      .lte('work_date', monthEnd)
      .eq('is_active', false);

    if (data) {
      const summaries: Record<string, DaySummary> = {};
      for (const entry of data as TimeEntry[]) {
        const d = entry.work_date;
        if (!summaries[d]) {
          summaries[d] = { totalHours: 0, hasApproved: false, entryCount: 0 };
        }
        summaries[d].totalHours += calcDurationHours(entry.start_utc, entry.end_utc, entry.break_minutes);
        if (entry.approved) summaries[d].hasApproved = true;
        summaries[d].entryCount++;
      }
      setDaySummaries(summaries);
    }
  }, [household?.household_id, currentMonth]);

  useEffect(() => {
    fetchMonthEntries();
  }, [fetchMonthEntries]);

  const goToPrevMonth = () => {
    const prev = subMonths(currentMonth, 1);
    if (prev.getFullYear() >= YEAR) {
      setCurrentMonth(prev);
    }
  };

  const goToNextMonth = () => {
    const next = addMonths(currentMonth, 1);
    if (next.getFullYear() <= YEAR) {
      setCurrentMonth(next);
    }
  };

  const canGoPrev = subMonths(currentMonth, 1).getFullYear() >= YEAR;
  const canGoNext = addMonths(currentMonth, 1).getFullYear() <= YEAR;

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={goToPrevMonth}
        disabled={!canGoPrev}
        style={[styles.navBtn, !canGoPrev && styles.navBtnDisabled]}
      >
        <Ionicons name="chevron-back" size={24} color={canGoPrev ? '#212121' : '#E0E0E0'} />
      </TouchableOpacity>
      <Text style={styles.monthTitle}>{format(currentMonth, 'MMMM yyyy')}</Text>
      <TouchableOpacity
        onPress={goToNextMonth}
        disabled={!canGoNext}
        style={[styles.navBtn, !canGoNext && styles.navBtnDisabled]}
      >
        <Ionicons name="chevron-forward" size={24} color={canGoNext ? '#212121' : '#E0E0E0'} />
      </TouchableOpacity>
    </View>
  );

  const renderDaysOfWeek = () => (
    <View style={styles.daysOfWeek}>
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
        <Text key={day} style={styles.dayOfWeekText}>{day}</Text>
      ))}
    </View>
  );

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const rows: React.ReactNode[] = [];
    let days: React.ReactNode[] = [];
    let day = startDate;

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        const dateStr = format(day, 'yyyy-MM-dd');
        const isCurrentMonth = isSameMonth(day, monthStart);
        const isToday = dateStr === today;
        const summary = daySummaries[dateStr];
        const cloneDay = new Date(day);

        days.push(
          <TouchableOpacity
            key={dateStr}
            style={[
              styles.cell,
              isToday && styles.cellToday,
              !isCurrentMonth && styles.cellOutside,
            ]}
            onPress={() => {
              if (isCurrentMonth) onSelectDate(dateStr);
            }}
            disabled={!isCurrentMonth}
          >
            <Text
              style={[
                styles.cellDayText,
                isToday && styles.cellDayTextToday,
                !isCurrentMonth && styles.cellDayTextOutside,
              ]}
            >
              {format(day, 'd')}
            </Text>
            {summary && isCurrentMonth && (
              <View style={styles.cellIndicators}>
                <Text style={styles.cellHours}>
                  {summary.totalHours.toFixed(1)}h
                </Text>
                {summary.hasApproved && (
                  <Ionicons name="lock-closed" size={10} color="#4CAF50" />
                )}
              </View>
            )}
          </TouchableOpacity>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <View key={day.toString()} style={styles.row}>
          {days}
        </View>
      );
      days = [];
    }

    return <View>{rows}</View>;
  };

  return (
    <ScrollView style={styles.container}>
      {renderHeader()}
      {renderDaysOfWeek()}
      {renderCells()}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#4A90D9' }]} />
          <Text style={styles.legendText}>Has entries</Text>
        </View>
        <View style={styles.legendItem}>
          <Ionicons name="lock-closed" size={12} color="#4CAF50" />
          <Text style={styles.legendText}>Has approved entries</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    padding: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  navBtn: {
    padding: 8,
  },
  navBtnDisabled: {
    opacity: 0.3,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#212121',
  },
  daysOfWeek: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dayOfWeekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#9E9E9E',
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 6,
    paddingBottom: 4,
    borderRadius: 8,
    margin: 1,
  },
  cellToday: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#4A90D9',
  },
  cellOutside: {
    opacity: 0.3,
  },
  cellDayText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
  },
  cellDayTextToday: {
    color: '#4A90D9',
    fontWeight: '800',
  },
  cellDayTextOutside: {
    color: '#BDBDBD',
  },
  cellIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  cellHours: {
    fontSize: 9,
    color: '#4A90D9',
    fontWeight: '600',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    paddingVertical: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: '#757575',
  },
});
