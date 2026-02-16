import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { differenceInSeconds, parseISO } from 'date-fns';
import { formatTimer } from '../utils/duration';
import { formatTimeEastern } from '../utils/timezone';

interface TimerCardProps {
  startUtc: string;
}

export function TimerCard({ startUtc }: TimerCardProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = parseISO(startUtc);
    const tick = () => {
      setElapsed(differenceInSeconds(new Date(), start));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [startUtc]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Active Shift</Text>
      <Text style={styles.timer}>{formatTimer(elapsed)}</Text>
      <Text style={styles.startedAt}>
        Started at {formatTimeEastern(startUtc, 'h:mm a')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#E8F5E9',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: '#388E3C',
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  timer: {
    fontSize: 48,
    fontWeight: '700',
    color: '#1B5E20',
    fontVariant: ['tabular-nums'],
  },
  startedAt: {
    fontSize: 14,
    color: '#4CAF50',
    marginTop: 8,
  },
});
