import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useTimeEntries } from '../hooks/useTimeEntries';
import { useSettings } from '../hooks/useSettings';
import { EntryList } from '../components/EntryList';
import { ManualEntryModal } from '../components/ManualEntryModal';
import { formatDateDisplay } from '../utils/timezone';
import { totalHours, formatHours } from '../utils/duration';

interface DayDetailScreenProps {
  date: string; // YYYY-MM-DD
  onBack: () => void;
}

export function DayDetailScreen({ date, onBack }: DayDetailScreenProps) {
  const { user, role } = useAuth();
  const { entries, loading, addEntry, deleteEntry, approveEntry, refetch } = useTimeEntries(date);
  const { settings } = useSettings();
  const [manualModalVisible, setManualModalVisible] = useState(false);

  const dayTotal = totalHours(entries);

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

  const handleApproveAll = async () => {
    const unapproved = entries.filter(e => !e.approved && !e.is_active);
    if (unapproved.length === 0) {
      Alert.alert('Info', 'All entries are already approved.');
      return;
    }
    for (const entry of unapproved) {
      await approveEntry(entry.id, true);
    }
    Alert.alert('Done', `Approved ${unapproved.length} entries.`);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#4A90D9" />
          <Text style={styles.backText}>Calendar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refetch} />
        }
      >
        <Text style={styles.dateTitle}>{formatDateDisplay(date)}</Text>

        <View style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Total Hours</Text>
            <Text style={styles.summaryValue}>{formatHours(dayTotal)}</Text>
          </View>
          {settings && settings.hourly_rate > 0 && (
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Est. Pay</Text>
              <Text style={styles.summaryValue}>
                ${(dayTotal * settings.hourly_rate).toFixed(2)}
              </Text>
            </View>
          )}
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Entries</Text>
            <Text style={styles.summaryValue}>
              {entries.filter(e => !e.is_active).length}
            </Text>
          </View>
        </View>

        {/* Admin actions */}
        {role === 'admin' && (
          <View style={styles.adminActions}>
            <TouchableOpacity style={styles.approveAllBtn} onPress={handleApproveAll}>
              <Ionicons name="checkmark-done-circle" size={20} color="#fff" />
              <Text style={styles.approveAllText}>Approve All</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Add entry button */}
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setManualModalVisible(true)}
        >
          <Ionicons name="add-circle-outline" size={20} color="#4A90D9" />
          <Text style={styles.addBtnText}>Add Manual Entry</Text>
        </TouchableOpacity>

        {/* Entries */}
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
        initialDate={date}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backText: {
    color: '#4A90D9',
    fontSize: 16,
    fontWeight: '600',
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  dateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#212121',
    textAlign: 'center',
    marginBottom: 16,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#757575',
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#212121',
    marginTop: 4,
  },
  adminActions: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 8,
  },
  approveAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  approveAllText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4A90D9',
    borderStyle: 'dashed',
    marginBottom: 16,
    gap: 8,
  },
  addBtnText: {
    color: '#4A90D9',
    fontSize: 15,
    fontWeight: '600',
  },
});
