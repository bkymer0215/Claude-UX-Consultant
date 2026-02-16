import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Switch,
  Platform,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase } from '../utils/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { HouseholdMember, TimeEntry } from '../types/database';
import { entriesToCsv } from '../utils/csv';

export function SettingsScreen() {
  const { user, role, household, signOut } = useAuth();
  const { settings, updateSettings } = useSettings();
  const [hourlyRate, setHourlyRate] = useState('');
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');

  useEffect(() => {
    if (settings) {
      setHourlyRate(settings.hourly_rate.toString());
    }
  }, [settings]);

  useEffect(() => {
    fetchMembers();
  }, [household?.household_id]);

  const fetchMembers = async () => {
    if (!household?.household_id) return;
    const { data } = await supabase
      .from('household_members')
      .select('*')
      .eq('household_id', household.household_id);
    if (data) setMembers(data as HouseholdMember[]);
  };

  const handleSaveRate = async () => {
    const rate = parseFloat(hourlyRate);
    if (isNaN(rate) || rate < 0) {
      Alert.alert('Error', 'Please enter a valid hourly rate.');
      return;
    }
    const { error } = await updateSettings({ hourly_rate: rate });
    if (error) {
      Alert.alert('Error', error);
    } else {
      Alert.alert('Saved', `Hourly rate set to $${rate.toFixed(2)}`);
    }
  };

  const handleToggleSitterEdit = async (value: boolean) => {
    const { error } = await updateSettings({ allow_sitter_edit_approved: value });
    if (error) {
      Alert.alert('Error', error);
    }
  };

  const handleExportAll = async () => {
    if (!household?.household_id) return;

    const { data, error } = await supabase
      .from('time_entries')
      .select('*')
      .eq('household_id', household.household_id)
      .eq('is_active', false)
      .order('work_date', { ascending: true })
      .order('start_utc', { ascending: true });

    if (error || !data || data.length === 0) {
      Alert.alert('No Data', 'No entries to export.');
      return;
    }

    const csv = entriesToCsv(data as TimeEntry[]);
    const filename = 'babysitter_2026_all.csv';
    const fileUri = FileSystem.documentDirectory + filename;

    await FileSystem.writeAsStringAsync(fileUri, csv);

    if (Platform.OS !== 'web' && await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
      });
    } else {
      await Share.share({ message: csv, title: filename });
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  // Sitter settings (simpler)
  if (role === 'sitter') {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Profile</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{user?.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={styles.infoValue}>Babysitter</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Household</Text>
            <Text style={styles.infoValue}>{household?.household_name}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Help</Text>
          <Text style={styles.helpText}>
            - Use the "Today" tab to clock in and out{'\n'}
            - Add manual entries for past work{'\n'}
            - View your calendar to see all entries{'\n'}
            - Use Summary to see your totals{'\n'}
            - Approved entries may be locked from editing
          </Text>
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={20} color="#F44336" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // Admin settings
  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Hourly Rate</Text>
        <View style={styles.rateRow}>
          <Text style={styles.dollarSign}>$</Text>
          <TextInput
            style={styles.rateInput}
            value={hourlyRate}
            onChangeText={setHourlyRate}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveRate}>
            <Text style={styles.saveBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Permissions</Text>
        <View style={styles.toggleRow}>
          <View style={styles.toggleInfo}>
            <Text style={styles.toggleLabel}>Allow sitter to edit approved entries</Text>
            <Text style={styles.toggleDesc}>When off, approved entries are locked</Text>
          </View>
          <Switch
            value={settings?.allow_sitter_edit_approved || false}
            onValueChange={handleToggleSitterEdit}
            trackColor={{ true: '#4CAF50' }}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Household Members</Text>
        {members.map(m => (
          <View key={m.user_id} style={styles.memberRow}>
            <View>
              <Text style={styles.memberName}>{m.display_name || 'Unknown'}</Text>
              <Text style={styles.memberRole}>{m.role}</Text>
            </View>
          </View>
        ))}

        <Text style={styles.joinCodeLabel}>Household Join Code:</Text>
        <Text style={styles.joinCode} selectable>
          {household?.household_id}
        </Text>
        <Text style={styles.joinCodeHint}>
          Share this code with your babysitter so they can join.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data</Text>
        <TouchableOpacity style={styles.exportBtn} onPress={handleExportAll}>
          <Ionicons name="download-outline" size={20} color="#fff" />
          <Text style={styles.exportBtnText}>Export All 2026 Data as CSV</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={20} color="#F44336" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    padding: 16,
  },
  section: {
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 12,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dollarSign: {
    fontSize: 20,
    fontWeight: '700',
    color: '#424242',
  },
  rateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    fontWeight: '600',
    backgroundColor: '#FAFAFA',
  },
  saveBtn: {
    backgroundColor: '#4A90D9',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  saveBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleInfo: {
    flex: 1,
    marginRight: 12,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
  },
  toggleDesc: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 2,
  },
  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  memberName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#212121',
  },
  memberRole: {
    fontSize: 12,
    color: '#757575',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  joinCodeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#424242',
    marginTop: 16,
  },
  joinCode: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#4A90D9',
    backgroundColor: '#F5F5F5',
    padding: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  joinCodeHint: {
    fontSize: 11,
    color: '#9E9E9E',
    marginTop: 4,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A90D9',
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  exportBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoLabel: {
    fontSize: 14,
    color: '#757575',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
  },
  helpText: {
    fontSize: 14,
    color: '#616161',
    lineHeight: 22,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F44336',
    marginBottom: 40,
    gap: 8,
  },
  signOutText: {
    color: '#F44336',
    fontSize: 16,
    fontWeight: '600',
  },
});
