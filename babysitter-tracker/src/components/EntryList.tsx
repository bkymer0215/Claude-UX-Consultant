import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TimeEntry, UserRole } from '../types/database';
import { formatTimeEastern } from '../utils/timezone';
import { calcDurationHours, formatHours } from '../utils/duration';

interface EntryListProps {
  entries: TimeEntry[];
  userRole: UserRole | null;
  userId: string | null;
  allowSitterEditApproved: boolean;
  onApprove?: (id: string, approved: boolean) => void;
  onDelete?: (id: string) => void;
  onEdit?: (entry: TimeEntry) => void;
}

export function EntryList({
  entries,
  userRole,
  userId,
  allowSitterEditApproved,
  onApprove,
  onDelete,
  onEdit,
}: EntryListProps) {
  const canEdit = (entry: TimeEntry): boolean => {
    if (userRole === 'admin') return true;
    if (entry.sitter_user_id !== userId) return false;
    if (entry.approved && !allowSitterEditApproved) return false;
    return true;
  };

  const handleDelete = (entry: TimeEntry) => {
    if (!canEdit(entry)) {
      Alert.alert('Locked', 'This entry is approved and cannot be modified.');
      return;
    }
    Alert.alert(
      'Delete Entry',
      'Are you sure you want to delete this entry?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete?.(entry.id),
        },
      ]
    );
  };

  if (entries.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No entries</Text>
      </View>
    );
  }

  return (
    <View>
      {entries
        .filter(e => !e.is_active)
        .map(entry => {
          const duration = calcDurationHours(entry.start_utc, entry.end_utc, entry.break_minutes);
          const editable = canEdit(entry);

          return (
            <View key={entry.id} style={[styles.entry, entry.approved && styles.entryApproved]}>
              <View style={styles.entryRow}>
                <View style={styles.timeBlock}>
                  <Text style={styles.timeText}>
                    {formatTimeEastern(entry.start_utc)} – {formatTimeEastern(entry.end_utc)}
                  </Text>
                  <Text style={styles.durationText}>{formatHours(duration)}</Text>
                </View>
                <View style={styles.badges}>
                  {entry.approved && (
                    <View style={styles.approvedBadge}>
                      <Ionicons name="lock-closed" size={12} color="#fff" />
                      <Text style={styles.approvedBadgeText}> Approved</Text>
                    </View>
                  )}
                </View>
              </View>

              {entry.notes ? (
                <Text style={styles.notes} numberOfLines={2}>
                  {entry.notes}
                </Text>
              ) : null}

              {entry.break_minutes > 0 && (
                <Text style={styles.breakText}>Break: {entry.break_minutes}min</Text>
              )}

              <View style={styles.actions}>
                {userRole === 'admin' && onApprove && (
                  <TouchableOpacity
                    style={[styles.actionBtn, entry.approved ? styles.unapproveBtn : styles.approveBtn]}
                    onPress={() => onApprove(entry.id, !entry.approved)}
                  >
                    <Ionicons
                      name={entry.approved ? 'lock-open' : 'checkmark-circle'}
                      size={16}
                      color="#fff"
                    />
                    <Text style={styles.actionBtnText}>
                      {entry.approved ? 'Unapprove' : 'Approve'}
                    </Text>
                  </TouchableOpacity>
                )}

                {editable && onEdit && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.editBtn]}
                    onPress={() => onEdit(entry)}
                  >
                    <Ionicons name="pencil" size={16} color="#fff" />
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>
                )}

                {editable && onDelete && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.deleteBtn]}
                    onPress={() => handleDelete(entry)}
                  >
                    <Ionicons name="trash" size={16} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#9E9E9E',
    fontSize: 16,
  },
  entry: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#4A90D9',
  },
  entryApproved: {
    borderLeftColor: '#4CAF50',
    backgroundColor: '#F1F8E9',
  },
  entryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeBlock: {
    flex: 1,
  },
  timeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
  },
  durationText: {
    fontSize: 14,
    color: '#757575',
    marginTop: 2,
  },
  badges: {
    flexDirection: 'row',
  },
  approvedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  approvedBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  notes: {
    fontSize: 13,
    color: '#616161',
    marginTop: 8,
    fontStyle: 'italic',
  },
  breakText: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  approveBtn: {
    backgroundColor: '#4CAF50',
  },
  unapproveBtn: {
    backgroundColor: '#FF9800',
  },
  editBtn: {
    backgroundColor: '#4A90D9',
  },
  deleteBtn: {
    backgroundColor: '#F44336',
  },
});
