import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO, setHours, setMinutes } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';
import { TIMEZONE, isDateIn2026, YEAR_START, YEAR_END } from '../utils/timezone';

interface ManualEntryModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: {
    work_date: string;
    start_utc: string;
    end_utc: string;
    break_minutes: number;
    notes: string;
  }) => void;
  initialDate?: string; // YYYY-MM-DD
}

export function ManualEntryModal({ visible, onClose, onSubmit, initialDate }: ManualEntryModalProps) {
  const [dateStr, setDateStr] = useState(initialDate || '2026-01-01');
  const [startHour, setStartHour] = useState('9');
  const [startMinute, setStartMinute] = useState('00');
  const [endHour, setEndHour] = useState('17');
  const [endMinute, setEndMinute] = useState('00');
  const [breakMins, setBreakMins] = useState('0');
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    if (!isDateIn2026(dateStr)) {
      Alert.alert('Invalid Date', 'Date must be within 2026.');
      return;
    }

    const sH = parseInt(startHour, 10);
    const sM = parseInt(startMinute, 10);
    const eH = parseInt(endHour, 10);
    const eM = parseInt(endMinute, 10);

    if (isNaN(sH) || isNaN(sM) || isNaN(eH) || isNaN(eM)) {
      Alert.alert('Invalid Time', 'Please enter valid hour and minute values.');
      return;
    }

    if (sH < 0 || sH > 23 || eH < 0 || eH > 23 || sM < 0 || sM > 59 || eM < 0 || eM > 59) {
      Alert.alert('Invalid Time', 'Hours must be 0-23, minutes 0-59.');
      return;
    }

    // Build local Eastern times
    const baseDate = parseISO(dateStr);
    const startLocal = setMinutes(setHours(baseDate, sH), sM);
    const endLocal = setMinutes(setHours(baseDate, eH), eM);

    if (endLocal <= startLocal) {
      Alert.alert('Invalid Range', 'End time must be after start time.');
      return;
    }

    const startUtc = fromZonedTime(startLocal, TIMEZONE).toISOString();
    const endUtc = fromZonedTime(endLocal, TIMEZONE).toISOString();
    const bm = parseInt(breakMins, 10) || 0;

    onSubmit({
      work_date: dateStr,
      start_utc: startUtc,
      end_utc: endUtc,
      break_minutes: bm,
      notes,
    });

    // Reset
    setNotes('');
    setBreakMins('0');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Add Manual Entry</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#757575" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form}>
            <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={dateStr}
              onChangeText={setDateStr}
              placeholder="2026-01-15"
              keyboardType="default"
            />
            <Text style={styles.hint}>Must be within 2026</Text>

            <View style={styles.timeRow}>
              <View style={styles.timeGroup}>
                <Text style={styles.label}>Start Time</Text>
                <View style={styles.timeInputRow}>
                  <TextInput
                    style={styles.timeInput}
                    value={startHour}
                    onChangeText={setStartHour}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="HH"
                  />
                  <Text style={styles.colon}>:</Text>
                  <TextInput
                    style={styles.timeInput}
                    value={startMinute}
                    onChangeText={setStartMinute}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="MM"
                  />
                </View>
              </View>

              <View style={styles.timeGroup}>
                <Text style={styles.label}>End Time</Text>
                <View style={styles.timeInputRow}>
                  <TextInput
                    style={styles.timeInput}
                    value={endHour}
                    onChangeText={setEndHour}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="HH"
                  />
                  <Text style={styles.colon}>:</Text>
                  <TextInput
                    style={styles.timeInput}
                    value={endMinute}
                    onChangeText={setEndMinute}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="MM"
                  />
                </View>
              </View>
            </View>
            <Text style={styles.hint}>24-hour format, Eastern Time</Text>

            <Text style={styles.label}>Break (minutes)</Text>
            <TextInput
              style={styles.input}
              value={breakMins}
              onChangeText={setBreakMins}
              keyboardType="number-pad"
              placeholder="0"
            />

            <Text style={styles.label}>Notes</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional notes..."
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
              <Text style={styles.submitBtnText}>Add Entry</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 6,
    marginTop: 12,
  },
  hint: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
  },
  notesInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  timeRow: {
    flexDirection: 'row',
    gap: 16,
  },
  timeGroup: {
    flex: 1,
  },
  timeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
    width: 60,
    textAlign: 'center',
  },
  colon: {
    fontSize: 20,
    fontWeight: '700',
    marginHorizontal: 4,
    color: '#424242',
  },
  submitBtn: {
    backgroundColor: '#4A90D9',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
