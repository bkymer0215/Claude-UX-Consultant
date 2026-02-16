import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useTimeEntries } from '../hooks/useTimeEntries';
import { useActiveShift } from '../hooks/useActiveShift';
import { useSettings } from '../hooks/useSettings';
import { TimerCard } from '../components/TimerCard';
import { EntryList } from '../components/EntryList';
import { ManualEntryModal } from '../components/ManualEntryModal';
import { todayEastern, formatDateDisplay } from '../utils/timezone';
import { totalHours, formatHours } from '../utils/duration';

export function TodayScreen() {
  const { user, role } = useAuth();
  const today = todayEastern();
  const { entries, loading, addEntry, deleteEntry, approveEntry, refetch } = useTimeEntries(today);
  const { activeShift, clockIn, clockOut } = useActiveShift();
  const { settings } = useSettings();
  const [manualModalVisible, setManualModalVisible] = useState(false);

  const handleClockIn = async () => {
    const { error } = await clockIn();
    if (error) {
      Alert.alert('Clock In Failed', error);
    }
  };

  const handleClockOut = async () => {
    const { error } = await clockOut();
    if (error) {
      Alert.alert('Clock Out Failed', error);
    } else {
      refetch();
    }
  };

  const handleManualEntry = async (data: {
    work_date: string;
    start_utc: string;
    end_utc: string;
    break_minutes: number;
    notes: string;
  }) => {
    const { error } = await addEntry(data);
    if (error) {
      Alert.alert('Error', error);
    } else {
      setManualModalVisible(false);
    }
  };

  const todayTotal = totalHours(entries);
  const isSitter = role === 'sitter';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refetch} />
        }
      >
        <Text style={styles.dateText}>{formatDateDisplay(today)}</Text>

        {/* Active shift timer */}
        {activeShift && <TimerCard startUtc={activeShift.start_utc} />}

        {/* Clock In/Out Button */}
        {(isSitter || role === 'admin') && (
          <TouchableOpacity
            style={[
              styles.clockButton,
              activeShift ? styles.clockOutButton : styles.clockInButton,
            ]}
            onPress={activeShift ? handleClockOut : handleClockIn}
          >
            <Ionicons
              name={activeShift ? 'stop-circle' : 'play-circle'}
              size={28}
              color="#fff"
            />
            <Text style={styles.clockButtonText}>
              {activeShift ? 'Clock Out' : 'Clock In'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Today's summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Today's Total</Text>
          <Text style={styles.summaryValue}>{formatHours(todayTotal)}</Text>
          {settings && settings.hourly_rate > 0 && (
            <Text style={styles.summaryPay}>
              ${(todayTotal * settings.hourly_rate).toFixed(2)}
            </Text>
          )}
        </View>

        {/* Manual entry button */}
        <TouchableOpacity
          style={styles.manualBtn}
          onPress={() => setManualModalVisible(true)}
        >
          <Ionicons name="add-circle-outline" size={20} color="#4A90D9" />
          <Text style={styles.manualBtnText}>Add Manual Entry</Text>
        </TouchableOpacity>

        {/* Entries list */}
        <Text style={styles.sectionTitle}>Today's Entries</Text>
        <EntryList
          entries={entries}
          userRole={role}
          userId={user?.id || null}
          allowSitterEditApproved={settings?.allow_sitter_edit_approved || false}
          onApprove={role === 'admin' ? approveEntry : undefined}
          onDelete={deleteEntry}
        />
      </ScrollView>

      <ManualEntryModal
        visible={manualModalVisible}
        onClose={() => setManualModalVisible(false)}
        onSubmit={handleManualEntry}
        initialDate={today}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  dateText: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
    marginBottom: 16,
  },
  clockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    gap: 12,
  },
  clockInButton: {
    backgroundColor: '#4CAF50',
  },
  clockOutButton: {
    backgroundColor: '#F44336',
  },
  clockButtonText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#757575',
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#212121',
    marginTop: 4,
  },
  summaryPay: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
    marginTop: 4,
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4A90D9',
    borderStyle: 'dashed',
    marginBottom: 20,
    gap: 8,
  },
  manualBtnText: {
    color: '#4A90D9',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 12,
  },
});
